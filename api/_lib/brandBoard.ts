import { asc, eq, sql } from "drizzle-orm";
import { isAssetStatus } from "../../config/assetLibrary.js";
import { brandTag } from "../../config/brandTags.js";
import type { BrandFile } from "../../config/clientBrand.js";
import { CHANGES_TAG } from "../../config/clientPortal.js";
import { type Sql, updateAssets } from "./assetLibrary.js";
import { loadKit } from "./brandKitStore.js";
import { addClientFile, isClientUpload } from "./clientFiles.js";
import { type getDb, schema } from "./orm.js";
import { clientKitOf } from "./publicGuide.js";

/**
 * A shared brand's files as its approval board (the Library's own statuses):
 * what is on it, moving a file, and adding a picture made in the client area.
 * Only ever this brand's files: those with its tag, and those in the
 * collection linked to it.
 */

type Db = ReturnType<typeof getDb>;

const VIDEO = /\/boards\/video\/|\.(?:mp4|mov|webm|m4v)(?:$|\?)/i;

interface FileRow {
  height: number | null;
  kind: string | null;
  open: number;
  status: string | null;
  title: string | null;
  url: string;
  width: number | null;
}

const toFile = (row: FileRow): BrandFile => {
  const isVideo = row.kind ? row.kind === "video" : VIDEO.test(row.url);
  return {
    height: row.height,
    kind: isVideo ? "video" : "image",
    openComments: row.open,
    status: isAssetStatus(row.status) ? row.status : "draft",
    title: row.title,
    url: row.url,
    width: row.width,
  };
};

const openOn = (url: unknown) => sql<number>`(
  SELECT count(*) FROM asset_comments ac
  WHERE ac.url = ${url} AND ac.parent_id IS NULL AND NOT ac.resolved
)::int`;

/** Every file of the brand, each once: its linked collection's first. */
export const filesOf = async (
  db: Db,
  kitId: string,
  collectionId: string | null
): Promise<BrandFile[]> => {
  const { collectionItems } = schema;
  const tagged = (await db.execute(sql`
    SELECT m.url, m.status, i.title, i.kind, i.width, i.height,
           ${openOn(sql`m.url`)} AS open
    FROM asset_meta m
    LEFT JOIN LATERAL (
      SELECT title, kind, width, height FROM collection_items c
      WHERE c.url = m.url ORDER BY c.created_at LIMIT 1
    ) i ON true
    WHERE m.tags @> ARRAY[${brandTag(kitId)}]::text[]
    ORDER BY m.updated_at DESC
  `)) as unknown as { rows: FileRow[] };
  const linked = collectionId
    ? await db
        .select({
          height: collectionItems.height,
          kind: collectionItems.kind,
          open: openOn(sql`${collectionItems}.url`),
          status: sql<string | null>`(
            SELECT a.status FROM asset_meta a WHERE a.url = ${collectionItems}.url
          )`,
          title: collectionItems.title,
          url: collectionItems.url,
          width: collectionItems.width,
        })
        .from(collectionItems)
        .where(eq(collectionItems.collectionId, collectionId))
        .orderBy(asc(collectionItems.sortOrder), asc(collectionItems.createdAt))
    : [];
  const files = new Map<string, BrandFile>();
  for (const row of [...linked, ...tagged.rows]) {
    if (!files.has(row.url)) {
      files.set(row.url, toFile(row));
    }
  }
  return [...files.values()];
};

const collectionOf = async (
  sqlOf: Sql,
  kitId: string
): Promise<string | null> => {
  const kit = await loadKit(sqlOf, kitId);
  return kit ? clientKitOf(kit).doc.libraryCollectionId : null;
};

/** Whether the file is one of a brand's that is shared with this person. */
export const isInSharedBrand = async (
  sqlOf: Sql,
  userId: string,
  url: string
): Promise<boolean> => {
  const kits = (await sqlOf`
    SELECT k.id AS kit_id
    FROM brand_kits k
    JOIN brand_members m
      ON m.user_id = ${userId} AND (m.kit_id = k.id OR m.kit_id = k.parent_id)
  `) as { kit_id: string }[];
  if (kits.length === 0) {
    return false;
  }
  const tags = kits.map((kit) => brandTag(kit.kit_id));
  const tagged = (await sqlOf`
    SELECT 1 FROM asset_meta
    WHERE url = ${url} AND tags && ${tags}::text[]
    LIMIT 1
  `) as unknown[];
  if (tagged.length > 0) {
    return true;
  }
  const linked = await Promise.all(
    kits.map((kit) => collectionOf(sqlOf, kit.kit_id))
  );
  const ids = linked.filter((id): id is string => Boolean(id));
  if (ids.length === 0) {
    return false;
  }
  const rows = (await sqlOf`
    SELECT 1 FROM collection_items
    WHERE url = ${url} AND collection_id = ANY(${ids}::uuid[])
    LIMIT 1
  `) as unknown[];
  return rows.length > 0;
};

interface Answer {
  body: unknown;
  status: number;
}

const refuse = (status: number, error: string): Answer => ({
  body: { error },
  status,
});

/**
 * Moves files to another column. The caller has checked that the brand is
 * open to them; an address that isn't one of its files is left alone.
 */
export const moveFiles = async (
  sqlOf: Sql,
  db: Db,
  userId: string,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const { status, urls } = body;
  if (!(isAssetStatus(status) && Array.isArray(urls))) {
    return refuse(400, "Which files, and where to?");
  }
  const files = await filesOf(db, kitId, await collectionOf(sqlOf, kitId));
  const own = files.map((file) => file.url).filter((url) => urls.includes(url));
  if (own.length === 0) {
    return refuse(403, "That file isn't in this brand");
  }
  const settled = status === "approved" || status === "final";
  await updateAssets(sqlOf, userId, own, {
    // Approved by moving it: the changes asked for are no longer waited on.
    removeTags: settled ? [CHANGES_TAG] : [],
    status,
  });
  return { body: { status, urls: own }, status: 200 };
};

/** Where a brand with no collection of its own keeps pictures made for it. */
const collectionForMade = async (
  db: Db,
  kitId: string
): Promise<string | null> => {
  const { brandKits, collections } = schema;
  const [kit] = await db
    .select({ name: brandKits.name })
    .from(brandKits)
    .where(eq(brandKits.id, kitId))
    .limit(1);
  if (!kit) {
    return null;
  }
  const name = `${kit.name}: made by clients`;
  const [had] = await db
    .select({ id: collections.id })
    .from(collections)
    .where(eq(collections.name, name))
    .limit(1);
  if (had) {
    return had.id;
  }
  const [made] = await db
    .insert(collections)
    .values({ name })
    .returning({ id: collections.id });
  return made?.id ?? null;
};

/** Keeps a picture made with the client area's tools among the brand's files. */
export const addMadePicture = async (
  sqlOf: Sql,
  db: Db,
  userId: string,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const url = typeof body.url === "string" ? body.url : "";
  if (!isClientUpload(url)) {
    return refuse(400, "Upload the picture here first");
  }
  const collectionId =
    (await collectionOf(sqlOf, kitId)) ?? (await collectionForMade(db, kitId));
  if (!collectionId) {
    return refuse(404, "That brand wasn't found");
  }
  await addClientFile(sqlOf, userId, collectionId, { ...body, url });
  await updateAssets(sqlOf, userId, [url], { addTags: [brandTag(kitId)] });
  return { body: { url }, status: 201 };
};
