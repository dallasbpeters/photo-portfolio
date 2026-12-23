import type { AssetComment } from "../../config/assetComment.js";
import { normalizeCommentBody } from "../../config/richComment.js";
import { AssetError, type Sql } from "./assetLibrary.js";

/**
 * Comments pinned on a library asset (db/patches/064_asset_comments.sql): a
 * point on a picture or a moment in a clip, each with a thread of replies,
 * resolved when it is dealt with. Keyed by the file's URL, like the rest of
 * the library, so a new version carries its comments (setVersion).
 */

interface Row {
  at: number | null;
  author: string;
  body: string;
  created_at: Date | string;
  id: string;
  parent_id: string | null;
  resolved: boolean;
  url: string;
  x: number | null;
  y: number | null;
}

const UUID = /^[0-9a-f-]{36}$/i;

const toComment = (row: Row): AssetComment => ({
  at: row.at,
  author: row.author,
  body: row.body,
  createdAt: new Date(row.created_at).toISOString(),
  id: row.id,
  parentId: row.parent_id,
  resolved: row.resolved,
  url: row.url,
  x: row.x,
  y: row.y,
});

/** A share between 0 and 1, or nothing. */
const share = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : null;

const seconds = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;

/** Every comment on an asset, oldest first: threads read top to bottom. */
export async function listComments(
  sql: Sql,
  url: unknown
): Promise<AssetComment[]> {
  if (typeof url !== "string" || !url) {
    throw new AssetError(400, "Which asset?");
  }
  const rows = (await sql`
    SELECT id, url, parent_id, x, y, at, body, author, resolved, created_at
    FROM asset_comments WHERE url = ${url} ORDER BY created_at
  `) as Row[];
  return rows.map(toComment);
}

/** Each asset's open threads, by URL, for the counts on the library's cards. */
export async function openCommentCounts(
  sql: Sql
): Promise<Record<string, number>> {
  const rows = (await sql`
    SELECT url, count(*)::int AS open FROM asset_comments
    WHERE parent_id IS NULL AND NOT resolved GROUP BY url
  `) as { open: number; url: string }[];
  return Object.fromEntries(rows.map((row) => [row.url, row.open]));
}

/** A new comment or reply. A reply takes its thread's asset and has no pin. */
export async function addComment(
  sql: Sql,
  user: { email: string; userId: string },
  raw: Record<string, unknown>
): Promise<AssetComment> {
  const body = normalizeCommentBody(raw.body);
  if (!body) {
    throw new AssetError(400, "Write a comment first");
  }
  const parentId =
    typeof raw.parentId === "string" && UUID.test(raw.parentId)
      ? raw.parentId
      : null;
  const url = typeof raw.url === "string" ? raw.url : "";
  if (!(parentId || url)) {
    throw new AssetError(400, "Which asset?");
  }
  const pinned = !parentId;
  const rows = (await sql`
    INSERT INTO asset_comments (url, parent_id, x, y, at, body, author, author_id)
    SELECT COALESCE(
             (SELECT url FROM asset_comments WHERE id = ${parentId}::uuid),
             ${url}
           ),
           ${parentId}::uuid,
           ${pinned ? share(raw.x) : null}::real,
           ${pinned ? share(raw.y) : null}::real,
           ${pinned ? seconds(raw.at) : null}::real,
           ${body},
           ${user.email.split("@")[0] || "Someone"},
           ${user.userId}::uuid
    RETURNING id, url, parent_id, x, y, at, body, author, resolved, created_at
  `) as Row[];
  const [row] = rows;
  if (!row) {
    throw new AssetError(404, "That thread is gone");
  }
  return toComment(row);
}

/** A thread marked done, or opened again. */
export async function resolveComment(
  sql: Sql,
  id: unknown,
  resolved: unknown
): Promise<void> {
  if (typeof id !== "string" || !UUID.test(id)) {
    throw new AssetError(400, "Which comment?");
  }
  await sql`
    UPDATE asset_comments SET resolved = ${resolved !== false}
    WHERE id = ${id}::uuid
  `;
}

/** A comment taken back; a thread's first comment takes its replies too. */
export async function deleteComment(sql: Sql, id: unknown): Promise<void> {
  if (typeof id !== "string" || !UUID.test(id)) {
    throw new AssetError(400, "Which comment?");
  }
  await sql`DELETE FROM asset_comments WHERE id = ${id}::uuid`;
}
