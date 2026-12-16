import {
  type AssetChange,
  type AssetVersion,
  cleanFilters,
  type LibraryAsset,
  MAX_BULK,
  MAX_VIEW_NAME,
  type MetaRow,
  mergeAssets,
  type PlaceRow,
  type SavedView,
} from "../../config/assetLibrary.js";
import type { getSql } from "./db.js";
import { parsePublicHttpUrl, sanitizeText } from "./httpUrl.js";

export type Sql = ReturnType<typeof getSql>;

/**
 * The asset library's reads and writes (config/assetLibrary.ts).
 *
 * Served from api/collections/index.ts, because the project is at Vercel's
 * function limit: GET ?assets=1, ?assets=versions&url=, ?assets=views, and
 * POST { action: "assets.update" | "assets.version" | "assets.delete" |
 * "assets.saveView" | "assets.deleteView" }.
 */

/** Postgres's "relation does not exist": the patch has not been run here. */
const isMissingTable = (err: unknown): boolean =>
  (err as { code?: string } | null)?.code === "42P01";

export class AssetError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const placeRows = (sql: Sql) => sql`
  SELECT 'photo' AS place, p.id, NULL::uuid AS item_id, c.label,
         p.url, p.title, p.alt, p.width, p.height, p.lqip, p.created_at,
         p.ai_description AS description, p.colors, p.is_published AS published,
         'image' AS kind
  FROM photos p
  LEFT JOIN categories c ON c.id = p.category_id
  UNION ALL
  SELECT 'collection', i.collection_id, i.id, col.name,
         i.url, i.title, i.alt, i.width, i.height, NULL, i.created_at,
         i.ai_description, i.colors, NULL, i.kind
  FROM collection_items i
  JOIN collections col ON col.id = i.collection_id
`;

/**
 * Every asset, merged from the portfolio and every collection.
 *
 * Sent whole rather than paged: the screen filters in the browser so search
 * answers as you type, and a row is a few hundred bytes. `ready` is false on a
 * database the patch has not reached yet, so the screen can say so instead of
 * failing.
 */
export async function listAssets(
  sql: Sql
): Promise<{ assets: LibraryAsset[]; ready: boolean }> {
  const places = placeRows(sql) as unknown as Promise<PlaceRow[]>;
  const metas = (
    sql`
      SELECT m.url, m.status, m.tags, m.rating, m.notes, m.updated_at,
             (SELECT count(*) FROM asset_versions v WHERE v.asset_id = m.id)
               AS versions
      FROM asset_meta m
    ` as unknown as Promise<MetaRow[]>
  ).then(
    (rows) => ({ ready: true, rows }),
    (err: unknown) => {
      if (isMissingTable(err)) {
        return { ready: false, rows: [] as MetaRow[] };
      }
      throw err;
    }
  );
  const [placeList, meta] = await Promise.all([places, metas]);
  return { assets: mergeAssets(placeList, meta.rows), ready: meta.ready };
}

const urlsOf = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) {
    return [];
  }
  const urls = raw
    .filter((url): url is string => typeof url === "string")
    .map((url) => parsePublicHttpUrl(url.trim()))
    .filter((url): url is string => Boolean(url));
  return [...new Set(urls)].slice(0, MAX_BULK);
};

/**
 * One change to many assets, in one statement.
 *
 * Only URLs that are in the library are written, so this cannot be used to
 * park metadata against an arbitrary address. Tags are merged, not replaced:
 * adding "print" to fifty pictures leaves each one's other tags alone.
 */
export async function updateAssets(
  sql: Sql,
  /** Who made the change; null for an agent running on its own. */
  userId: string | null,
  rawUrls: unknown,
  change: AssetChange
): Promise<number> {
  const urls = urlsOf(rawUrls);
  if (urls.length === 0) {
    throw new AssetError(400, "Pick at least one asset");
  }
  const add = change.addTags ?? [];
  const remove = change.removeTags ?? [];
  const status = change.status ?? null;
  const setRating = change.rating !== undefined;
  const rating = change.rating ? change.rating : null;
  const setNotes = change.notes !== undefined;
  const notes = change.notes ?? null;

  const rows = (await sql`
    INSERT INTO asset_meta (url, status, tags, rating, notes, updated_by)
    SELECT u,
           COALESCE(${status}::text, 'draft'),
           ARRAY(SELECT DISTINCT t FROM unnest(${add}::text[]) t
                 WHERE NOT t = ANY(${remove}::text[]) ORDER BY 1),
           ${rating}::smallint,
           ${notes}::text,
           ${userId}::uuid
    FROM unnest(${urls}::text[]) AS u
    WHERE EXISTS (SELECT 1 FROM photos WHERE url = u)
       OR EXISTS (SELECT 1 FROM collection_items WHERE url = u)
    ON CONFLICT (url) DO UPDATE SET
      status = COALESCE(${status}::text, asset_meta.status),
      tags = ARRAY(SELECT DISTINCT t
                   FROM unnest(asset_meta.tags || ${add}::text[]) t
                   WHERE NOT t = ANY(${remove}::text[]) ORDER BY 1),
      rating = CASE WHEN ${setRating} THEN ${rating}::smallint
                    ELSE asset_meta.rating END,
      notes = CASE WHEN ${setNotes} THEN ${notes}::text
                   ELSE asset_meta.notes END,
      updated_by = ${userId}::uuid,
      updated_at = now()
    RETURNING url
  `) as { url: string }[];
  return rows.length;
}

/**
 * Takes assets out of the library: off the portfolio, out of every collection,
 * with their status, tags, versions and comments. One transaction, so a file is
 * never half gone.
 *
 * Boards keep their pictures. A board's photo item points at the photo row and
 * the database deletes the item with it (007_boards.sql), so those items are
 * first turned into plain pictures that hold the address themselves.
 *
 * The file stays in storage for the same reason: a board may still show it.
 *
 * URLs are matched exactly as stored, never parsed: they are only compared
 * with rows that exist, and a tidied address would miss its own row.
 */
export async function deleteAssets(
  sql: Sql,
  rawUrls: unknown
): Promise<number> {
  const urls = Array.isArray(rawUrls)
    ? [
        ...new Set(
          rawUrls.filter((u): u is string => typeof u === "string" && u !== "")
        ),
      ]
    : [];
  if (urls.length === 0) {
    throw new AssetError(400, "Pick at least one asset");
  }
  if (urls.length > MAX_BULK) {
    throw new AssetError(400, `Delete at most ${MAX_BULK} at a time`);
  }
  const [, items, photos] = (await sql.transaction([
    sql`UPDATE board_items AS b SET
          kind = 'reference', image_url = p.url, photo_id = NULL
        FROM photos p
        WHERE b.photo_id = p.id AND p.url = ANY(${urls}::text[])`,
    sql`DELETE FROM collection_items WHERE url = ANY(${urls}::text[])
        RETURNING url`,
    sql`DELETE FROM photos WHERE url = ANY(${urls}::text[]) RETURNING url`,
    sql`UPDATE collections SET cover_url = NULL
        WHERE cover_url = ANY(${urls}::text[])`,
    sql`DELETE FROM asset_comments WHERE url = ANY(${urls}::text[])`,
    // Its versions go with it (asset_versions cascades).
    sql`DELETE FROM asset_meta WHERE url = ANY(${urls}::text[])`,
  ])) as { url: string }[][];
  return new Set([...(items ?? []), ...(photos ?? [])].map((row) => row.url))
    .size;
}

export async function listVersions(
  sql: Sql,
  url: string
): Promise<AssetVersion[]> {
  const rows = (await sql`
    SELECT v.id, v.url, v.width, v.height, v.note, v.created_at
    FROM asset_versions v
    JOIN asset_meta m ON m.id = v.asset_id
    WHERE m.url = ${url}
    ORDER BY v.created_at DESC
  `) as {
    created_at: Date | string;
    height: number | null;
    id: string;
    note: string | null;
    url: string;
    width: number | null;
  }[];
  return rows.map((row) => ({
    createdAt: new Date(row.created_at).toISOString(),
    height: row.height,
    id: row.id,
    note: row.note,
    url: row.url,
    width: row.width,
  }));
}

const size = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : null;

/**
 * Makes another file the current version of an asset: a new upload, or an
 * earlier version brought back.
 *
 * The asset's URL is changed everywhere it is used (the portfolio photo, every
 * collection item, a collection cover that pointed at it, and the asset's own
 * record) in one transaction, so nothing is left pointing at the old file.
 * Derived data that described the old picture (blur placeholder, original,
 * colors, description) is cleared so it is worked out again for the new one.
 *
 * Boards are left alone: a board is a record of what was placed on it.
 */
export async function setVersion(
  sql: Sql,
  userId: string,
  body: Record<string, unknown>
): Promise<{ url: string }> {
  const current =
    typeof body.url === "string" ? parsePublicHttpUrl(body.url.trim()) : null;
  const next =
    typeof body.newUrl === "string"
      ? parsePublicHttpUrl(body.newUrl.trim())
      : null;
  if (!(current && next)) {
    throw new AssetError(400, "A version needs the asset and the new file");
  }
  if (current === next) {
    return { url: current };
  }
  const width = size(body.width);
  const height = size(body.height);
  const note =
    typeof body.note === "string"
      ? sanitizeText(body.note).slice(0, 200) || null
      : null;

  const [counts] = (await sql`
    SELECT
      (SELECT count(*) FROM photos WHERE url = ${current})
      + (SELECT count(*) FROM collection_items WHERE url = ${current})
      AS here,
      (SELECT count(*) FROM photos WHERE url = ${next})
      + (SELECT count(*) FROM collection_items WHERE url = ${next})
      + (SELECT count(*) FROM asset_meta WHERE url = ${next})
      AS taken
  `) as { here: number | string; taken: number | string }[];
  if (Number(counts?.here ?? 0) === 0) {
    throw new AssetError(404, "That asset is not in the library");
  }
  if (Number(counts?.taken ?? 0) > 0) {
    throw new AssetError(409, "That file is already a separate asset");
  }

  await sql.transaction([
    sql`INSERT INTO asset_meta (url, updated_by)
        VALUES (${current}, ${userId}::uuid)
        ON CONFLICT (url) DO NOTHING`,
    // The file being replaced, recorded once so the history starts at the
    // first upload rather than at the first replacement.
    sql`INSERT INTO asset_versions (asset_id, url, width, height, created_at)
        SELECT m.id, m.url,
               COALESCE(p.width, i.width), COALESCE(p.height, i.height),
               COALESCE(p.created_at, i.created_at, m.created_at)
        FROM asset_meta m
        LEFT JOIN LATERAL (
          SELECT width, height, created_at FROM photos WHERE url = m.url
          ORDER BY created_at LIMIT 1
        ) p ON true
        LEFT JOIN LATERAL (
          SELECT width, height, created_at FROM collection_items
          WHERE url = m.url ORDER BY created_at LIMIT 1
        ) i ON true
        WHERE m.url = ${current}
        ON CONFLICT (asset_id, url) DO NOTHING`,
    sql`INSERT INTO asset_versions
          (asset_id, url, width, height, note, created_by)
        SELECT id, ${next}, ${width}::int, ${height}::int, ${note}::text,
               ${userId}::uuid
        FROM asset_meta WHERE url = ${current}
        ON CONFLICT (asset_id, url) DO NOTHING`,
    sql`UPDATE photos SET
          url = ${next},
          width = COALESCE(${width}::int, width),
          height = COALESCE(${height}::int, height),
          lqip = NULL, original_url = NULL, original_width = NULL,
          original_height = NULL, ai_description = NULL, colors = NULL
        WHERE url = ${current}`,
    sql`UPDATE collection_items AS i SET
          url = ${next},
          width = COALESCE(${width}::int, i.width),
          height = COALESCE(${height}::int, i.height),
          ai_description = NULL, colors = NULL
        WHERE i.url = ${current}`,
    sql`UPDATE collections SET cover_url = ${next}
        WHERE cover_url = ${current}`,
    sql`UPDATE asset_meta SET url = ${next}, updated_by = ${userId}::uuid,
          updated_at = now()
        WHERE url = ${current}`,
    // Its comments are about the asset, so they follow the new file.
    sql`UPDATE asset_comments SET url = ${next} WHERE url = ${current}`,
  ]);
  return { url: next };
}

export async function listViews(sql: Sql): Promise<SavedView[]> {
  try {
    const rows = (await sql`
      SELECT id, name, filters FROM asset_views ORDER BY lower(name)
    `) as { filters: unknown; id: string; name: string }[];
    return rows.map((row) => ({
      filters: cleanFilters(row.filters),
      id: row.id,
      name: row.name,
    }));
  } catch (err) {
    if (isMissingTable(err)) {
      return [];
    }
    throw err;
  }
}

export async function saveView(
  sql: Sql,
  userId: string,
  body: Record<string, unknown>
): Promise<SavedView> {
  const name = sanitizeText(
    typeof body.name === "string" ? body.name : ""
  ).slice(0, MAX_VIEW_NAME);
  if (!name) {
    throw new AssetError(400, "A view needs a name");
  }
  const filters = cleanFilters(body.filters);
  const rows = (await sql`
    INSERT INTO asset_views (name, filters, created_by)
    VALUES (${name}, ${JSON.stringify(filters)}::jsonb, ${userId}::uuid)
    RETURNING id
  `) as { id: string }[];
  const [row] = rows;
  if (!row) {
    throw new AssetError(500, "The view was not saved");
  }
  return { filters, id: row.id, name };
}

export async function deleteView(sql: Sql, id: unknown): Promise<void> {
  if (typeof id !== "string" || !id) {
    throw new AssetError(400, "Which view?");
  }
  await sql`DELETE FROM asset_views WHERE id = ${id}::uuid`;
}
