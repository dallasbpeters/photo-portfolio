import { MAX_COMMENT_BODY } from "../../config/comments.js";
import type { getSql } from "./db.js";
import { notify } from "./notify.js";
import { toIso } from "./timestamps.js";

/**
 * Comments on a brand guide, each about one section (patch 062). Left by
 * whoever is signed in to the admin, listed together at the foot of the guide,
 * and each new one goes to the notification bell like a client's comment on a
 * review does.
 *
 * Reached through /api/brand-kits/<id>: GET ?comments=1 lists them, and POST
 * with `comment` set adds, resolves or deletes one.
 */

type Sql = ReturnType<typeof getSql>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SECTION = 80;
const NAME_PARTS = /[._-]+/;

interface Row {
  anchor: string;
  author: string;
  body: string;
  created_at: string | Date;
  id: string;
  resolved: boolean;
  section: string;
}

export interface BrandKitCommentDto {
  anchor: string;
  author: string;
  body: string;
  createdAt: string;
  id: string;
  resolved: boolean;
  section: string;
}

const toDto = (row: Row): BrandKitCommentDto => ({
  anchor: row.anchor,
  author: row.author,
  body: row.body,
  createdAt: toIso(row.created_at),
  id: row.id,
  resolved: row.resolved,
  section: row.section,
});

const text = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** "dallas.peters@x.com" → "Dallas Peters": a name to sign the comment with. */
export const authorOf = (email: string): string =>
  (email.split("@")[0] ?? email)
    .split(NAME_PARTS)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ") || email;

export const listKitComments = async (
  sql: Sql,
  kitId: string
): Promise<BrandKitCommentDto[]> => {
  const rows = (await sql`
    SELECT id, section, anchor, author, body, resolved, created_at
    FROM brand_kit_comments
    WHERE kit_id = ${kitId}
    ORDER BY created_at ASC
  `) as Row[];
  return rows.map(toDto);
};

interface Out {
  body: unknown;
  status: number;
}

const addComment = async (
  sql: Sql,
  kitId: string,
  input: Record<string, unknown>,
  email: string
): Promise<Out> => {
  const section = text(input.section, MAX_SECTION);
  const body = text(input.body, MAX_COMMENT_BODY);
  if (!(section && body)) {
    return { body: { error: "Write a comment first" }, status: 400 };
  }
  const anchor = text(input.anchor, MAX_SECTION);
  const kit = (await sql`
    SELECT name FROM brand_kits WHERE id = ${kitId} LIMIT 1
  `) as { name: string }[];
  if (kit.length === 0) {
    return { body: { error: "Brand kit not found" }, status: 404 };
  }
  const author = authorOf(email);
  const rows = (await sql`
    INSERT INTO brand_kit_comments (kit_id, section, anchor, author, body)
    VALUES (${kitId}, ${section}, ${anchor}, ${author}, ${body})
    RETURNING id, section, anchor, author, body, resolved, created_at
  `) as Row[];
  const comment = toDto(rows[0]);
  await notify(sql, {
    body: `${author}: ${body}`,
    dedupeKey: `brand-comment-${comment.id}`,
    kind: "brand.comment",
    subjectId: kitId,
    subjectType: "brand-kit",
    title: `New comment on ${kit[0].name} · ${section}`,
    url: `/admin/brand-kits/${kitId}/guide#${anchor || "comments"}`,
  });
  return { body: { comment }, status: 201 };
};

/** Adds, resolves or deletes one comment on the kit, by `input.comment`. */
export const kitCommentAction = async (
  sql: Sql,
  kitId: string,
  input: Record<string, unknown>,
  email: string
): Promise<Out> => {
  if (input.comment === "add") {
    return await addComment(sql, kitId, input, email);
  }
  const id = typeof input.id === "string" ? input.id : "";
  if (!UUID.test(id)) {
    return { body: { error: "A comment id is required" }, status: 400 };
  }
  if (input.comment === "resolve") {
    const rows = (await sql`
      UPDATE brand_kit_comments SET resolved = ${input.resolved !== false}
      WHERE id = ${id} AND kit_id = ${kitId}
      RETURNING id, section, anchor, author, body, resolved, created_at
    `) as Row[];
    return rows[0]
      ? { body: { comment: toDto(rows[0]) }, status: 200 }
      : { body: { error: "Comment not found" }, status: 404 };
  }
  if (input.comment === "delete") {
    await sql`
      DELETE FROM brand_kit_comments WHERE id = ${id} AND kit_id = ${kitId}
    `;
    return { body: { ok: true }, status: 200 };
  }
  return { body: { error: "Unknown comment action" }, status: 400 };
};
