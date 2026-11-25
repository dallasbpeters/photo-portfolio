import { rowToItemDto } from "./boardDto.js";
import { type IncomingItem, parseIncomingItem } from "./boardItemParse.js";
import { loadItems, replaceItems } from "./boardItemsStore.js";
import type { getSql } from "./db.js";

/**
 * A board's version history (db/patches/054_board_versions.sql): its items
 * after each change, who made it and when.
 *
 * The owner saves every second or two while working, so one row stands for
 * ten minutes of their work and is kept current until the next row starts. A
 * visitor's edit and a restore are each a row of their own. Before the first
 * visitor edit the board as it was is kept too, so their change can always
 * be undone.
 *
 * Items are stored as the board sends them (rowToItemDto) and restored
 * through the same parsing a save uses, so a restore is a save.
 */

type Sql = ReturnType<typeof getSql>;

export type VersionSource = "owner" | "restore" | "visitor";

export interface BoardVersionSummary {
  author: string;
  createdAt: string;
  id: string;
  itemCount: number;
  note: string | null;
  source: VersionSource;
  updatedAt: string;
}

/** How long the owner's saves go on filling the same version. */
const OWNER_SPAN_MS = 10 * 60 * 1000;
/** Versions shown in the history; older ones stay stored. */
const LISTED = 100;

const iso = (v: Date | string) => new Date(v).toISOString();

const snapshotOf = async (sql: Sql, boardId: string) =>
  (await loadItems(sql, boardId)).map((row) => rowToItemDto(row, {}));

/**
 * Keeps the board as it is now. The owner's saves refresh their latest
 * version while it is under ten minutes old; anything else starts a new one.
 */
export const recordVersion = async (
  sql: Sql,
  boardId: string,
  who: { author: string; note?: string | null; source: VersionSource }
): Promise<void> => {
  const items = JSON.stringify(await snapshotOf(sql, boardId));
  if (who.source === "owner") {
    const latest = (await sql`
      SELECT id, source, created_at FROM board_versions
      WHERE board_id = ${boardId}
      ORDER BY created_at DESC LIMIT 1
    `) as { created_at: Date | string; id: string; source: string }[];
    const [last] = latest;
    if (
      last?.source === "owner" &&
      Date.now() - new Date(last.created_at).getTime() < OWNER_SPAN_MS
    ) {
      await sql`
        UPDATE board_versions
        SET items = ${items}::jsonb, author = ${who.author}, updated_at = now()
        WHERE id = ${last.id}
      `;
      return;
    }
  }
  await sql`
    INSERT INTO board_versions (board_id, items, author, source, note)
    VALUES (${boardId}, ${items}::jsonb, ${who.author}, ${who.source},
            ${who.note ?? null})
  `;
};

/** Keeps the board as it is, if nothing has been kept yet. */
export const keepBaseline = async (sql: Sql, boardId: string) => {
  const any = (await sql`
    SELECT 1 FROM board_versions WHERE board_id = ${boardId} LIMIT 1
  `) as unknown[];
  if (any.length === 0) {
    await recordVersion(sql, boardId, { author: "Owner", source: "owner" });
  }
};

export const listVersions = async (
  sql: Sql,
  boardId: string
): Promise<BoardVersionSummary[]> => {
  const rows = (await sql`
    SELECT id, author, source, note, created_at, updated_at,
           jsonb_array_length(items) AS item_count
    FROM board_versions
    WHERE board_id = ${boardId}
    ORDER BY created_at DESC
    LIMIT ${LISTED}
  `) as {
    author: string;
    created_at: Date | string;
    id: string;
    item_count: number | string;
    note: string | null;
    source: VersionSource;
    updated_at: Date | string;
  }[];
  return rows.map((r) => ({
    author: r.author,
    createdAt: iso(r.created_at),
    id: r.id,
    itemCount: Number(r.item_count),
    note: r.note,
    source: r.source,
    updatedAt: iso(r.updated_at),
  }));
};

/** One version's items, as the board sends them; null when not this board's. */
export const versionItems = async (
  sql: Sql,
  boardId: string,
  versionId: string
): Promise<unknown[] | null> => {
  const rows = (await sql`
    SELECT items FROM board_versions
    WHERE id = ${versionId} AND board_id = ${boardId}
    LIMIT 1
  `) as { items: unknown }[];
  const items = rows[0]?.items;
  return Array.isArray(items) ? items : null;
};

/**
 * Puts a version's items back on the board, keeping what was there as a
 * version first, so a restore can itself be undone.
 */
export const restoreVersion = async (
  sql: Sql,
  boardId: string,
  versionId: string,
  author: string
): Promise<boolean> => {
  const items = await versionItems(sql, boardId, versionId);
  if (!items) {
    return false;
  }
  await keepBaseline(sql, boardId);
  const parsed = items
    .map(parseIncomingItem)
    .filter((i): i is IncomingItem => i !== null);
  await replaceItems(sql, boardId, parsed);
  await sql`UPDATE boards SET updated_at = now() WHERE id = ${boardId}`;
  const when = (await sql`
    SELECT created_at FROM board_versions WHERE id = ${versionId}
  `) as { created_at: Date | string }[];
  await recordVersion(sql, boardId, {
    author,
    note: when[0] ? `Restored the version of ${iso(when[0].created_at)}` : null,
    source: "restore",
  });
  return true;
};
