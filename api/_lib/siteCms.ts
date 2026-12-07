import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  type CmsCollection,
  type CmsItem,
  cleanCollection,
  cleanFields,
  cleanItem,
} from "../../config/cmsModel.js";
import type { getSql } from "./db.js";
import { parseJsonBody } from "./parseBody.js";
import { loadSanityCms } from "./sanityCms.js";

/**
 * A board's CMS (patch 063): its collections and their items, for the site
 * builder. Admin only; a visitor reads content through the published site.
 *
 *   GET  /api/boards/<id>?part=cms                 every collection and item
 *   POST /api/boards/<id>?part=cms  { action, ... }
 *     saveCollection { collection }  creates (no id) or updates one
 *     deleteCollection { id }        and its items
 *     saveItem { item }              creates (no id) or updates one
 *     deleteItem { id }
 *
 * Every value passes the shared cleaners (config/cmsModel.ts) first.
 */

type Sql = ReturnType<typeof getSql>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** More than a site needs; a guard against a runaway client. */
const MAX_COLLECTIONS = 50;
const MAX_ITEMS = 2000;

interface CollectionRow {
  fields: unknown;
  id: string;
  name: string;
  slug: string;
}

interface ItemRow {
  collection_id: string;
  id: string;
  slug: string;
  sort_order: number;
  status: string;
  title: string;
  values: unknown;
}

export interface CmsDto {
  collections: CmsCollection[];
  items: CmsItem[];
}

const toCollection = (row: CollectionRow): CmsCollection => ({
  fields: cleanFields(row.fields),
  id: row.id,
  name: row.name,
  slug: row.slug,
});

const toItem = (collection: CmsCollection, row: ItemRow): CmsItem | null =>
  cleanItem(collection, {
    id: row.id,
    slug: row.slug,
    sortOrder: row.sort_order,
    status: row.status,
    title: row.title,
    values: row.values,
  });

export const loadCms = async (sql: Sql, boardId: string): Promise<CmsDto> => {
  const collections = (
    (await sql`
      SELECT id, name, slug, fields
      FROM site_cms_collections
      WHERE board_id = ${boardId}
      ORDER BY sort_order ASC, created_at ASC
    `) as CollectionRow[]
  ).map(toCollection);
  if (collections.length === 0) {
    return { collections, items: [] };
  }
  const rows = (await sql`
    SELECT i.id, i.collection_id, i.title, i.slug, i.status, i."values",
      i.sort_order
    FROM site_cms_items i
    JOIN site_cms_collections c ON c.id = i.collection_id
    WHERE c.board_id = ${boardId}
    ORDER BY i.sort_order ASC, i.created_at ASC
  `) as ItemRow[];
  const byId = new Map(collections.map((c) => [c.id, c]));
  const items = rows.flatMap((row) => {
    const collection = byId.get(row.collection_id);
    const item = collection ? toItem(collection, row) : null;
    return item ? [item] : [];
  });
  return { collections, items };
};

/** The board's own collections and items, with Sanity's when it has one. */
export const loadBoardCms = async (
  sql: Sql,
  boardId: string
): Promise<CmsDto> => {
  const [own, sanity] = await Promise.all([
    loadCms(sql, boardId),
    loadSanityCms(),
  ]);
  return sanity
    ? {
        collections: [...own.collections, ...sanity.collections],
        items: [...own.items, ...sanity.items],
      }
    : own;
};

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === "23505";

const saveCollection = async (
  sql: Sql,
  boardId: string,
  raw: unknown
): Promise<CmsCollection | string> => {
  const input =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const id =
    typeof input.id === "string" && UUID.test(input.id) ? input.id : null;
  const clean = cleanCollection({ ...input, id: id ?? "new" });
  if (!clean) {
    return "A collection needs a name";
  }
  const fields = JSON.stringify(clean.fields);
  if (id) {
    const rows = (await sql`
      UPDATE site_cms_collections
      SET name = ${clean.name}, slug = ${clean.slug}, fields = ${fields}::jsonb,
        updated_at = now()
      WHERE id = ${id} AND board_id = ${boardId}
      RETURNING id, name, slug, fields
    `) as CollectionRow[];
    return rows[0] ? toCollection(rows[0]) : "Collection not found";
  }
  const [{ n } = { n: 0 }] = (await sql`
    SELECT count(*)::int AS n FROM site_cms_collections WHERE board_id = ${boardId}
  `) as { n: number }[];
  if (n >= MAX_COLLECTIONS) {
    return `A site can have ${MAX_COLLECTIONS} collections`;
  }
  const rows = (await sql`
    INSERT INTO site_cms_collections (board_id, name, slug, fields, sort_order)
    VALUES (${boardId}, ${clean.name}, ${clean.slug}, ${fields}::jsonb, ${n})
    RETURNING id, name, slug, fields
  `) as CollectionRow[];
  return rows[0] ? toCollection(rows[0]) : "Couldn't create the collection";
};

const collectionOf = async (
  sql: Sql,
  boardId: string,
  id: unknown
): Promise<CmsCollection | null> => {
  if (typeof id !== "string" || !UUID.test(id)) {
    return null;
  }
  const rows = (await sql`
    SELECT id, name, slug, fields FROM site_cms_collections
    WHERE id = ${id} AND board_id = ${boardId}
  `) as CollectionRow[];
  return rows[0] ? toCollection(rows[0]) : null;
};

const saveItem = async (
  sql: Sql,
  boardId: string,
  raw: unknown
): Promise<CmsItem | string> => {
  const input =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const collection = await collectionOf(sql, boardId, input.collectionId);
  if (!collection) {
    return "Collection not found";
  }
  const id =
    typeof input.id === "string" && UUID.test(input.id) ? input.id : null;
  const clean = cleanItem(collection, { ...input, id: id ?? "new" });
  if (!clean) {
    return "An item needs a title";
  }
  const values = JSON.stringify(clean.values);
  let rows: ItemRow[];
  if (id) {
    rows = (await sql`
      UPDATE site_cms_items
      SET title = ${clean.title}, slug = ${clean.slug}, status = ${clean.status},
        "values" = ${values}::jsonb, sort_order = ${clean.sortOrder},
        updated_at = now()
      WHERE id = ${id} AND collection_id = ${collection.id}
      RETURNING id, collection_id, title, slug, status, "values", sort_order
    `) as ItemRow[];
  } else {
    const [{ n } = { n: 0 }] = (await sql`
      SELECT count(*)::int AS n FROM site_cms_items
      WHERE collection_id = ${collection.id}
    `) as { n: number }[];
    if (n >= MAX_ITEMS) {
      return `A collection can have ${MAX_ITEMS} items`;
    }
    rows = (await sql`
      INSERT INTO site_cms_items
        (collection_id, title, slug, status, "values", sort_order)
      VALUES (${collection.id}, ${clean.title}, ${clean.slug}, ${clean.status},
        ${values}::jsonb, ${typeof input.sortOrder === "number" ? clean.sortOrder : n})
      RETURNING id, collection_id, title, slug, status, "values", sort_order
    `) as ItemRow[];
  }
  const item = rows[0] ? toItem(collection, rows[0]) : null;
  return item ?? "Item not found";
};

const remove = async (
  sql: Sql,
  boardId: string,
  action: "deleteCollection" | "deleteItem",
  id: unknown
): Promise<boolean> => {
  if (typeof id !== "string" || !UUID.test(id)) {
    return false;
  }
  const rows =
    action === "deleteCollection"
      ? ((await sql`
          DELETE FROM site_cms_collections
          WHERE id = ${id} AND board_id = ${boardId}
          RETURNING id
        `) as unknown[])
      : ((await sql`
          DELETE FROM site_cms_items i
          USING site_cms_collections c
          WHERE i.id = ${id} AND c.id = i.collection_id
            AND c.board_id = ${boardId}
          RETURNING i.id
        `) as unknown[]);
  return rows.length > 0;
};

/** The board must exist; `?part=cms` on /api/boards/<id> routes here. */
export const handleCms = async (
  sql: Sql,
  boardId: string,
  req: VercelRequest,
  res: VercelResponse
) => {
  if (!UUID.test(boardId)) {
    return res.status(404).json({ error: "Board not found" });
  }
  if (req.method === "GET") {
    return res.status(200).json(await loadBoardCms(sql, boardId));
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const body = parseJsonBody(req.body);
  try {
    switch (body.action) {
      case "saveCollection": {
        const saved = await saveCollection(sql, boardId, body.collection);
        return typeof saved === "string"
          ? res.status(400).json({ error: saved })
          : res.status(200).json({ collection: saved });
      }
      case "saveItem": {
        const saved = await saveItem(sql, boardId, body.item);
        return typeof saved === "string"
          ? res.status(400).json({ error: saved })
          : res.status(200).json({ item: saved });
      }
      case "deleteCollection":
      case "deleteItem":
        return (await remove(sql, boardId, body.action, body.id))
          ? res.status(204).end()
          : res.status(404).json({ error: "Not found" });
      default:
        return res.status(400).json({ error: "Unknown CMS action" });
    }
  } catch (error) {
    if (isUniqueViolation(error)) {
      return res.status(409).json({ error: "That slug is already in use" });
    }
    throw error;
  }
};
