import type { BrandKitDoc } from "../../config/brandKit.js";
import type { KitDeliverable } from "../../config/kitDeliverables.js";
import { loadKits, writeKitEdit } from "./brandKitStore.js";
import type { getSql } from "./db.js";

/**
 * What points at a frame on a board, kept true when the frame moves or goes.
 *
 * Two things name a frame by board and item id: a brand kit's deliverables
 * (in the kit's document) and a client design (brand_decks.frame_id, or the
 * whole board when frame_id is null). A frame moved to another board gets
 * new ids there, and both are pointed at it; a frame deleted is taken off
 * both, so nothing goes on trying to sync, print or fill in a design that
 * no longer exists.
 */

type Sql = ReturnType<typeof getSql>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID = /^[\w-]{1,100}$/;
const MAX_IDS = 500;

/** A board id, else null. */
export const boardIdOf = (value: unknown): string | null =>
  typeof value === "string" && UUID.test(value) ? value : null;

/** Old item id → new, from a request; bad pairs are dropped. */
export const idMapOf = (value: unknown): Map<string, string> => {
  const out = new Map<string, string>();
  if (!value || typeof value !== "object") {
    return out;
  }
  for (const [from, to] of Object.entries(value)) {
    if (out.size >= MAX_IDS) {
      break;
    }
    if (ID.test(from) && typeof to === "string" && ID.test(to)) {
      out.set(from, to);
    }
  }
  return out;
};

/** Item ids from a request; null means every frame on the board. */
export const itemIdsOf = (value: unknown): string[] | null =>
  Array.isArray(value)
    ? value
        .filter((id): id is string => typeof id === "string" && ID.test(id))
        .slice(0, MAX_IDS)
    : null;

/** A kit's deliverables after the change, or null when none was touched. */
export const changedDeliverables = (
  list: readonly KitDeliverable[],
  change: (d: KitDeliverable) => KitDeliverable | null
): KitDeliverable[] | null => {
  let touched = false;
  const next: KitDeliverable[] = [];
  for (const d of list) {
    const after = change(d);
    if (after !== d) {
      touched = true;
    }
    if (after) {
      next.push(after);
    }
  }
  return touched ? next : null;
};

const rewriteKits = async (
  sql: Sql,
  change: (d: KitDeliverable) => KitDeliverable | null
): Promise<number> => {
  const kits = await loadKits(sql);
  let changed = 0;
  for (const kit of kits) {
    const next = changedDeliverables(kit.doc.deliverables ?? [], change);
    if (next) {
      const doc: BrandKitDoc = { ...kit.doc, deliverables: next };
      // biome-ignore lint/performance/noAwaitInLoops: one kit's version at a time
      await writeKitEdit(sql, kit.id, doc);
      changed += 1;
    }
  }
  return changed;
};

/** Points every kit and client design at the frames' new home. */
export const repointFrameRefs = async (
  sql: Sql,
  from: string,
  to: string,
  ids: ReadonlyMap<string, string>
): Promise<{ decks: number; kits: number }> => {
  let decks = 0;
  for (const [oldId, newId] of ids) {
    // biome-ignore lint/performance/noAwaitInLoops: a handful of frames per move
    const moved = (await sql`
      UPDATE brand_decks SET board_id = ${to}::uuid, frame_id = ${newId}::uuid
      WHERE board_id = ${from}::uuid AND frame_id = ${oldId}::uuid
      RETURNING id
    `) as { id: string }[];
    decks += moved.length;
  }
  const kits = await rewriteKits(sql, (d) => {
    const newId = d.boardId === from ? ids.get(d.itemId) : undefined;
    return newId ? { ...d, boardId: to, itemId: newId } : d;
  });
  return { decks, kits };
};

/**
 * Takes the frames off every kit and client design. `itemIds` null: the
 * whole board is gone, so every design on it goes, whole-board ones too.
 * A client's words for a design that is gone go with it (cascade).
 */
export const forgetFrameRefs = async (
  sql: Sql,
  boardId: string,
  itemIds: readonly string[] | null
): Promise<{ decks: number; kits: number }> => {
  const gone = itemIds ? new Set(itemIds) : null;
  let decks = 0;
  if (gone) {
    const ids = [...gone].filter((id) => UUID.test(id));
    if (ids.length > 0) {
      const removed = (await sql`
        DELETE FROM brand_decks
        WHERE board_id = ${boardId}::uuid AND frame_id = ANY(${ids}::uuid[])
        RETURNING id
      `) as { id: string }[];
      decks = removed.length;
    }
  } else {
    const removed = (await sql`
      DELETE FROM brand_decks WHERE board_id = ${boardId}::uuid RETURNING id
    `) as { id: string }[];
    decks = removed.length;
  }
  const kits = await rewriteKits(sql, (d) =>
    d.boardId === boardId && (!gone || gone.has(d.itemId)) ? null : d
  );
  return { decks, kits };
};

/**
 * Forgets only what is really gone, as the database says, never as a
 * caller says: the whole board when it no longer exists, else those of
 * `itemIds` no longer on it. A frame still there is never taken off.
 */
export const forgetMissing = async (
  sql: Sql,
  boardId: string,
  asked: unknown
): Promise<{ decks: number; kits: number }> => {
  const [board] = (await sql`
    SELECT id FROM boards WHERE id = ${boardId}::uuid
  `) as { id: string }[];
  if (!board) {
    return await forgetFrameRefs(sql, boardId, null);
  }
  const ids = (itemIdsOf(asked) ?? []).filter((id) => UUID.test(id));
  if (ids.length === 0) {
    return { decks: 0, kits: 0 };
  }
  const here = (await sql`
    SELECT id FROM board_items
    WHERE board_id = ${boardId}::uuid AND id = ANY(${ids}::uuid[])
  `) as { id: string }[];
  const kept = new Set(here.map((row) => row.id));
  const gone = ids.filter((id) => !kept.has(id));
  return gone.length > 0
    ? await forgetFrameRefs(sql, boardId, gone)
    : { decks: 0, kits: 0 };
};

/**
 * POST /api/boards/<id>?part=frames, the admin's (the body already parsed):
 *   { action: "moved", to, ids: { oldItemId: newItemId } }  frames moved to `to`
 *   { action: "forget", itemIds? }   frames deleted, or the whole board
 */
export const handleFrameRefs = async (
  sql: Sql,
  boardId: string,
  req: { body: unknown; method?: string },
  res: {
    setHeader: (name: string, value: string) => unknown;
    status: (code: number) => { json: (body: unknown) => unknown };
  }
) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const from = boardIdOf(boardId);
  const body = (
    req.body && typeof req.body === "object" ? req.body : {}
  ) as Record<string, unknown>;
  if (!from) {
    return res.status(400).json({ error: "That board isn't one" });
  }
  if (body.action === "moved") {
    const to = boardIdOf(body.to);
    const ids = idMapOf(body.ids);
    if (!to || ids.size === 0) {
      return res.status(400).json({ error: "Say where the frames went" });
    }
    return res.status(200).json(await repointFrameRefs(sql, from, to, ids));
  }
  if (body.action === "forget") {
    return res.status(200).json(await forgetMissing(sql, from, body.itemIds));
  }
  return res.status(400).json({ error: "Unknown action" });
};
