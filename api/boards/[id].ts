import type { VercelRequest, VercelResponse } from "@vercel/node";
import { MAX_BOARD_ITEMS, MAX_WIRES } from "../../config/canvas.js";
import {
  checkWire,
  type GraphItem,
  hasCycle,
  loopMessage,
  withWire,
} from "../../config/graph.js";
import { getBearerUser, getSessionUser } from "../_lib/auth.js";
import {
  type BoardRole,
  boardRoleFor,
  handleBoardMembers,
} from "../_lib/boardAccess.js";
import { rowToBoardDto } from "../_lib/boardDto.js";
import {
  type IncomingItem,
  type IncomingSource,
  type IncomingWire,
  parseIncomingItem,
  parseIncomingSource,
  parseIncomingWire,
} from "../_lib/boardItemParse.js";
import {
  lastPerId,
  loadItems,
  replaceItemsQueries,
} from "../_lib/boardItemsStore.js";
import { usesKitPaints, withKitPaints } from "../_lib/boardKitPaints.js";
import type { BoardRow, BoardSourceRow, BoardWireRow } from "../_lib/boards.js";
import { saveRefusal } from "../_lib/boardVersion.js";
import { recordVersion } from "../_lib/boardVersions.js";
import { componentsUsedBy } from "../_lib/brandComponents.js";
import { loadKits } from "../_lib/brandKitStore.js";
import { parseColorVars } from "../_lib/colorVars.js";
import { handleCors } from "../_lib/cors.js";
import { getSql } from "../_lib/db.js";
import { forgetFrameRefs, handleFrameRefs } from "../_lib/frameRefs.js";
import { sanitizeText } from "../_lib/httpUrl.js";
import { handleSiteAddress } from "../_lib/liveSite.js";
import { slugify } from "../_lib/pages.js";
import { parseJsonBody } from "../_lib/parseBody.js";
import { loadRecipeUses, rowToUseDto } from "../_lib/recipeStore.js";
import { handleSanityPages } from "../_lib/sanityPages.js";
import { handleCms } from "../_lib/siteCms.js";
import { handleSiteDeploy } from "../_lib/siteDeploy.js";

type Sql = ReturnType<typeof getSql>;
type User = ReturnType<typeof getBearerUser>;

/** A planning board draws on a handful of places, not hundreds. */
const MAX_SOURCES = 50;

const loadSources = async (
  sql: Sql,
  boardId: string
): Promise<BoardSourceRow[]> =>
  (await sql`
    SELECT id, provider, url, title
    FROM board_sources
    WHERE board_id = ${boardId}
    ORDER BY created_at ASC
  `) as BoardSourceRow[];

const loadWires = async (sql: Sql, boardId: string): Promise<BoardWireRow[]> =>
  (await sql`
    SELECT id, source_item_id, source_port, target_item_id, target_port
    FROM board_wires
    WHERE board_id = ${boardId}
    ORDER BY created_at ASC
  `) as BoardWireRow[];

async function handleGet(
  sql: Sql,
  user: User,
  id: string,
  res: VercelResponse,
  /** What the reader may do: the admin, a member's level, or a visitor. */
  access: "admin" | BoardRole | null = user ? "admin" : null
) {
  // The admin addresses a board by id; a published link addresses it by slug.
  // UUIDs and slugs cannot collide, so one lookup serves both.
  const rows = (await sql`
    SELECT id, title, cover_url, is_public, slug, created_at, updated_at,
           color_vars
    FROM boards
    WHERE id::text = ${id} OR slug = ${id}
    LIMIT 1
  `) as BoardRow[];

  const [board] = rows;
  if (!board) {
    return res.status(404).json({ error: "Board not found" });
  }
  // A private board is only visible to a signed-in admin. Published boards are
  // readable by anyone, which is what publishing means.
  if (!(board.is_public || user)) {
    return res.status(404).json({ error: "Board not found" });
  }

  const [loadedItems, allWires, sources] = await Promise.all([
    loadItems(sql, board.id),
    loadWires(sql, board.id),
    loadSources(sql, board.id),
  ]);
  // Kit colors as the kits have them now, so the published page matches the
  // board (boardKitPaints.ts). Kits are read only when something uses one.
  const items = usesKitPaints(loadedItems)
    ? withKitPaints(loadedItems, await loadKits(sql).catch(() => []))
    : loadedItems;
  // Wires are the machinery. A visitor gets the results the board arrived at,
  // not the pipeline that produced them.
  const wires = user ? allWires : [];
  // Admin only, loaded only for an owner: a recipe group's library entry and
  // whether a newer version exists is working state, not something a published
  // board owes a visitor. The nodes themselves are ordinary items and travel.
  const recipeUses = user
    ? (await loadRecipeUses(sql, board.id)).map(rowToUseDto)
    : undefined;
  // An anonymous visitor gets the graph but not the upstream error text — see
  // ItemDtoOptions for why the prompt stays and the error does not. Sources are
  // withheld from them entirely by rowToBoardDto.
  const components = await componentsUsedBy(sql, items);
  return res.status(200).json({
    ...rowToBoardDto(
      board,
      items,
      wires,
      { isPublicReader: !user },
      sources,
      recipeUses
    ),
    access,
    components,
  });
}

/**
 * Replaces the board's wires and sources, the same way items are replaced and
 * for the same reason: the canvas owns the arrangement, so anything absent was
 * deleted (or detached).
 *
 * Statements, not calls: they run in the save's one transaction, after the
 * items, so a wire drawn between two items added in the same save has both
 * endpoints present when its foreign keys are checked. Wires are cleared
 * wholesale rather than diffed: a reconnected input changes which wire
 * occupies it, and board_wires_unique_target would reject the insert before
 * the old row had gone.
 */
const replaceWiresQueries = (
  sql: Sql,
  boardId: string,
  wires: IncomingWire[]
) => {
  const clear = sql`DELETE FROM board_wires WHERE board_id = ${boardId}`;
  // Deduplicated by id: a collision here can only be the same wire twice in
  // one payload (a drop handler that ran twice for one gesture).
  const unique = lastPerId(wires);
  if (unique.length === 0) {
    return [clear];
  }
  const rows = unique.map((w) => ({
    id: w.id,
    source_item_id: w.sourceItemId,
    source_port: w.sourcePort,
    target_item_id: w.targetItemId,
    target_port: w.targetPort,
  }));
  return [
    clear,
    sql`
      INSERT INTO board_wires (
        id, board_id, source_item_id, source_port, target_item_id, target_port
      )
      SELECT r.id, ${boardId}::uuid, r.source_item_id, r.source_port,
             r.target_item_id, r.target_port
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(
        id uuid, source_item_id uuid, source_port text,
        target_item_id uuid, target_port text
      )
    `,
  ];
};

const replaceSourcesQueries = (
  sql: Sql,
  boardId: string,
  sources: IncomingSource[]
) => {
  const clear = sql`DELETE FROM board_sources WHERE board_id = ${boardId}`;
  if (sources.length === 0) {
    return [clear];
  }
  const rows = lastPerId(sources).map((src) => ({
    id: src.id,
    provider: src.provider,
    title: src.title,
    url: src.url,
  }));
  return [
    clear,
    sql`
      INSERT INTO board_sources (id, board_id, provider, url, title)
      SELECT r.id, ${boardId}::uuid, r.provider, r.url, r.title
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(
        id uuid, provider text, url text, title text
      )
      ON CONFLICT (board_id, url) DO NOTHING
    `,
  ];
};

/**
 * The wires worth storing, and whether the set as a whole is runnable.
 *
 * Two different failure modes, deliberately handled differently. A single
 * malformed wire is dropped, exactly as parseIncomingItem drops a malformed
 * item — one bad entry should not cost the rest of the save. A cycle is a
 * property of the whole set, and dropping one edge of it arbitrarily would hand
 * back a graph the user did not draw, so that fails the request instead.
 */
function resolveWires(
  graphItems: GraphItem[],
  raw: unknown[]
): { error: string } | { wires: IncomingWire[] } {
  if (raw.length > MAX_WIRES) {
    return { error: `A board is limited to ${MAX_WIRES} connections.` };
  }

  const parsed = raw
    .map(parseIncomingWire)
    .filter((wire): wire is IncomingWire => wire !== null);

  // Checked against an empty wire set, which validates every rule except the
  // acyclicity one — that needs the final set and is applied below.
  const wellFormed = parsed.filter(
    (wire) => checkWire(graphItems, [], wire).ok
  );

  // The canvas's own rule, via withWire: a single-value input keeps the latest
  // wire, a many-value input keeps them all. Collapsing every port to one wire
  // silently dropped a Brand, Palette or second reference on every save.
  const wires = wellFormed.reduce<IncomingWire[]>(
    (kept, wire) => withWire(graphItems, kept, wire),
    []
  );

  if (hasCycle(graphItems, wires)) {
    return { error: loopMessage(graphItems, wires) };
  }
  return { wires };
}

/**
 * The slug a board being published should take, or null to keep what it has.
 *
 * A board is only reachable publicly once it has a slug, so publishing mints
 * one. Existing slugs are kept: changing it would break a link already shared.
 */
async function mintSlug(
  sql: Sql,
  id: string,
  title: string | null
): Promise<string | null> {
  const current = (await sql`
    SELECT slug, title FROM boards WHERE id::text = ${id} LIMIT 1
  `) as { slug: string | null; title: string }[];

  if (current[0]?.slug) {
    return null;
  }

  const base = slugify(title ?? current[0]?.title ?? "board") || "board";

  // Every slug that could collide, fetched at once — a suffix loop that
  // queried per attempt would be a round trip per clash.
  const taken = (await sql`
    SELECT slug FROM boards
    WHERE slug = ${base} OR slug LIKE ${`${base}-%`}
  `) as { slug: string | null }[];
  const used = new Set(taken.map((row) => row.slug));

  let slug = base;
  // Suffix until free rather than failing the publish on a title clash.
  for (let n = 2; used.has(slug); n += 1) {
    slug = `${base}-${n}`;
  }
  return slug;
}

/** The sources the body sends: null when it sends none, a string when refused. */
const parseSources = (sources: unknown): IncomingSource[] | string | null => {
  if (!Array.isArray(sources)) {
    return null;
  }
  if (sources.length > MAX_SOURCES) {
    return `A board is limited to ${MAX_SOURCES} sources.`;
  }
  return sources
    .map(parseIncomingSource)
    .filter((source): source is IncomingSource => source !== null);
};

/** The board-level fields a PATCH may carry; null for each one it doesn't. */
const parseDetails = (body: Record<string, unknown>) => ({
  coverUrl:
    typeof body.coverUrl === "string"
      ? sanitizeText(body.coverUrl).slice(0, 2000)
      : null,
  isPublic: typeof body.isPublic === "boolean" ? body.isPublic : null,
  title:
    typeof body.title === "string"
      ? sanitizeText(body.title).slice(0, 120)
      : null,
});

async function handlePatch(
  sql: Sql,
  user: User,
  id: string,
  req: VercelRequest,
  res: VercelResponse
) {
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const body = parseJsonBody(req.body);
  const refused = await saveRefusal(sql, id, body);
  if (refused) {
    return res.status(refused.status).json(refused.body);
  }

  let parsedItems: IncomingItem[] | null = null;
  if (Array.isArray(body.items)) {
    if (body.items.length > MAX_BOARD_ITEMS) {
      return res
        .status(400)
        .json({ error: `A board is limited to ${MAX_BOARD_ITEMS} items.` });
    }
    // Malformed items are dropped rather than failing the save, so one bad
    // entry cannot cost the user the rest of their arrangement.
    parsedItems = body.items
      .map(parseIncomingItem)
      .filter((i): i is IncomingItem => i !== null);
  }

  // Wires are validated before anything is written, so a rejected graph leaves
  // the board exactly as it was rather than half-saved.
  let parsedWires: IncomingWire[] | null = null;
  if (Array.isArray(body.wires)) {
    const graphItems: GraphItem[] = parsedItems
      ? parsedItems.map((item) => ({
          config: item.config,
          id: item.id,
          kind: item.kind,
          nodeType: item.nodeType,
        }))
      : // Wires saved without items — validate against what is already stored.
        (await loadItems(sql, id)).map((row) => ({
          config: row.config,
          id: row.id,
          kind: row.kind,
          nodeType: row.node_type ?? null,
        }));

    const resolved = resolveWires(graphItems, body.wires);
    if ("error" in resolved) {
      return res.status(400).json({ error: resolved.error });
    }
    parsedWires = resolved.wires;
  }

  const parsedSources = parseSources(body.sources);
  if (typeof parsedSources === "string") {
    return res.status(400).json({ error: parsedSources });
  }

  const { coverUrl, isPublic, title } = parseDetails(body);
  const slug = isPublic === true ? await mintSlug(sql, id, title) : null;
  const colorVars = parseColorVars(body.colorVars);
  const colorVarsJson = colorVars ? JSON.stringify(colorVars) : null;

  // Everything the save writes goes in one transaction, one request: the
  // arrangement lands whole or not at all, and the board's version moves with
  // it. Written one statement at a time it took a round trip per item and wire,
  // and a request cut off part way left the board half saved.
  const results = await sql.transaction([
    ...(parsedItems ? replaceItemsQueries(sql, id, parsedItems) : []),
    ...(parsedWires ? replaceWiresQueries(sql, id, parsedWires) : []),
    ...(parsedSources ? replaceSourcesQueries(sql, id, parsedSources) : []),
    sql`
      UPDATE boards
      SET title = COALESCE(${title}, title),
          slug = COALESCE(${slug}, slug),
          is_public = COALESCE(${isPublic}, is_public),
          cover_url = COALESCE(${coverUrl}, cover_url),
          color_vars = COALESCE(${colorVarsJson}::jsonb, color_vars),
          updated_at = now()
      WHERE id::text = ${id}
      RETURNING id, title, cover_url, is_public, slug, created_at, updated_at,
                color_vars
    `,
  ]);
  const rows = results.at(-1) as BoardRow[];

  if (parsedItems) {
    // Kept in the board's history. Never at the cost of the save itself: a
    // database not yet given the history table still saves.
    await recordVersion(sql, id, {
      author: user?.email ?? "Owner",
      source: "owner",
    }).catch((e: unknown) => console.error("[board version]", e));
  }
  const [items, wires, sources] = await Promise.all([
    loadItems(sql, id),
    loadWires(sql, id),
    loadSources(sql, id),
  ]);
  return res
    .status(200)
    .json(rowToBoardDto(rows[0], items, wires, {}, sources));
}

async function handleDelete(
  sql: Sql,
  user: User,
  id: string,
  res: VercelResponse
) {
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  // board_items cascade, so the arrangement goes with the board.
  await sql`DELETE FROM boards WHERE id = ${id}`;
  // Its designs go off the kits and client pages too. The board is gone
  // either way: a failure here is logged, not the delete's.
  await forgetFrameRefs(sql, id, null).catch((e) =>
    console.error("[boards] forget frame refs", e)
  );
  return res.status(204).end();
}

/**
 * GET and PATCH, for the admin or a member. A member reads a board shared
 * with them as the admin does, and an editor saves it; neither publishes
 * (boardAccess.ts). Deleting stays the admin's, below.
 */
async function readOrSave(
  sql: Sql,
  user: User,
  id: string,
  req: VercelRequest,
  res: VercelResponse
) {
  const session = user ? null : getSessionUser(req.headers.authorization);
  const role = session ? await boardRoleFor(sql, session.userId, id) : null;
  const member =
    session && role ? { email: session.email, userId: session.userId } : null;
  if (req.method === "GET") {
    res.setHeader("Cache-Control", "private, no-store");
    return await handleGet(sql, user ?? member, id, res, user ? "admin" : role);
  }
  if (member && (role !== "editor" || "isPublic" in parseJsonBody(req.body))) {
    return res
      .status(403)
      .json({ error: "Only the board's owner can do that" });
  }
  return await handlePatch(sql, user ?? member, id, req, res);
}

type AdminPart = (
  sql: ReturnType<typeof getSql>,
  id: string,
  req: VercelRequest,
  res: VercelResponse
) => Promise<unknown>;

/**
 * The board's admin-only parts, by ?part=: who it is shared with, the
 * site's CMS (_lib/siteCms.ts), its pages in Sanity (_lib/sanityPages.ts),
 * its live site address (_lib/liveSite.ts) and its deploy to Vercel
 * (_lib/siteDeploy.ts).
 */
const ADMIN_PARTS: Record<string, AdminPart | undefined> = {
  cms: handleCms,
  deploy: handleSiteDeploy,
  frames: (sql, id, req, res) =>
    handleFrameRefs(
      sql,
      id,
      { body: parseJsonBody(req.body), method: req.method },
      res
    ),
  members: handleBoardMembers,
  sanity: (_sql, id, req, res) => handleSanityPages(id, req, res),
  site: handleSiteAddress,
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) {
    return;
  }

  const raw = req.query.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  if (!id) {
    return res.status(400).json({ error: "A board id is required" });
  }

  const sql = getSql();
  const user = getBearerUser(req.headers.authorization);

  try {
    // A part of the board only its admin reaches.
    const part = ADMIN_PARTS[String(req.query.part)];
    if (part) {
      return user
        ? await part(sql, id, req, res)
        : res.status(401).json({ error: "Unauthorized" });
    }
    if (req.method === "GET" || req.method === "PATCH") {
      return await readOrSave(sql, user, id, req, res);
    }
    if (req.method === "DELETE") {
      return await handleDelete(sql, user, id, res);
    }
    res.setHeader("Allow", "GET, PATCH, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error(e);
    const failed = req.method === "GET" ? "load" : "save";
    return res.status(500).json({ error: `Could not ${failed} this board` });
  }
}
