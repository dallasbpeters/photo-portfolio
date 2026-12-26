import { LOGO_COMMENT_SECTION } from "../../config/brandLogoSelection.js";
import {
  commentBodyHtml,
  commentBodyText,
  normalizeCommentBody,
} from "../../config/richComment.js";
import type { getSql } from "./db.js";
import { sendEmail } from "./email.js";
import {
  button,
  EMAIL_INK,
  EMAIL_RULE,
  EMAIL_TINT,
  emailFrame,
  escapeHtml,
  P,
} from "./emailLayout.js";
import { notify } from "./notify.js";
import { emailBrand, getSite } from "./site.js";
import { toIso } from "./timestamps.js";

/**
 * Comments on a brand guide, each about one section (patch 062). Left from the
 * guide by whoever is signed in, and never shown on the guide itself: they are
 * read, answered, resolved and deleted on the admin's Comments page, and each
 * new one goes to the notification bell like a client's comment on a review.
 *
 * GET /api/brand-kits?comments=all lists every kit's; POST /api/brand-kits/<id>
 * with `comment` set adds, replies to, resolves or deletes one.
 */

type Sql = ReturnType<typeof getSql>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAME_PARTS = /[._-]+/;
const MAX_SECTION = 80;

interface Row {
  anchor: string;
  author: string;
  body: string;
  created_at: string | Date;
  id: string;
  kit_id: string;
  kit_name: string;
  parent_id: string | null;
  resolved: boolean;
  section: string;
}

export interface BrandKitCommentDto {
  anchor: string;
  author: string;
  body: string;
  createdAt: string;
  id: string;
  kitId: string;
  kitName: string;
  /** The comment this answers; null for a comment left on the guide. */
  parentId: string | null;
  resolved: boolean;
  section: string;
}

const toDto = (row: Row): BrandKitCommentDto => ({
  anchor: row.anchor,
  author: row.author,
  body: row.body,
  createdAt: toIso(row.created_at),
  id: row.id,
  kitId: row.kit_id,
  kitName: row.kit_name,
  parentId: row.parent_id,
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

/** The newest 1,000 comments and replies, oldest first, with their kit's name. */
export const listAllKitComments = async (
  sql: Sql
): Promise<BrandKitCommentDto[]> => {
  const rows = (await sql`
    SELECT c.id, c.kit_id, k.name AS kit_name, c.parent_id, c.section,
      c.anchor, c.author, c.body, c.resolved, c.created_at
    FROM brand_kit_comments c
    JOIN brand_kits k ON k.id = c.kit_id
    ORDER BY c.created_at DESC
    LIMIT 1000
  `) as Row[];
  // The newest thousand, handed back oldest first.
  return rows.reverse().map(toDto);
};

/**
 * One section's comments on the given anchors, oldest first. With `ownerId`,
 * only the threads that account started: its comments and their answers.
 */
export const listKitComments = async (
  sql: Sql,
  kitId: string,
  section: string,
  anchors: readonly string[],
  ownerId: string | null = null
): Promise<BrandKitCommentDto[]> => {
  const rows = (await sql`
    SELECT c.id, c.kit_id, k.name AS kit_name, c.parent_id, c.section,
      c.anchor, c.author, c.body, c.resolved, c.created_at
    FROM brand_kit_comments c
    JOIN brand_kits k ON k.id = c.kit_id
    LEFT JOIN brand_kit_comments asked ON asked.id = c.parent_id
    WHERE c.kit_id = ${kitId}::uuid
      AND c.section = ${section}
      AND (${anchors.length === 0} OR c.anchor = ANY(${anchors}::text[]))
      AND (
        ${ownerId}::uuid IS NULL
        OR COALESCE(asked.user_id, c.user_id) = ${ownerId}::uuid
      )
    ORDER BY c.created_at
  `) as Row[];
  return rows.map(toDto);
};

export interface Out {
  body: unknown;
  status: number;
}

const OK: Out = { body: { ok: true }, status: 200 };

const addComment = async (
  sql: Sql,
  kitId: string,
  input: Record<string, unknown>,
  email: string,
  userId: string | null
): Promise<Out> => {
  const section = text(input.section, MAX_SECTION);
  const body = normalizeCommentBody(input.body);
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
    INSERT INTO brand_kit_comments
      (kit_id, section, anchor, author, body, user_id)
    VALUES
      (${kitId}, ${section}, ${anchor}, ${author}, ${body}, ${userId}::uuid)
    RETURNING id
  `) as { id: string }[];
  await notify(sql, {
    body: `${author}: ${commentBodyText(body)}`,
    dedupeKey: `brand-comment-${rows[0].id}`,
    kind: "brand.comment",
    subjectId: kitId,
    subjectType: "brand-kit",
    title: `New comment on ${kit[0].name} · ${section}`,
    url: "/admin/comments",
  });
  if (input.emailClients === true && section === LOGO_COMMENT_SECTION) {
    const clients = (await sql`
      SELECT DISTINCT u.email
      FROM brand_members m
      JOIN users u ON u.id = m.user_id
      WHERE m.kit_id = ${kitId} AND u.email IS NOT NULL
    `) as { email: string }[];
    const site = getSite();
    const url = `https://${site.domain}/shared/${encodeURIComponent(kitId)}/logos`;
    const title = "A comment on your logo option";
    const intro = `${site.ownerName} left a comment on a logo option in ${kit[0].name}`;
    const deliveries = await Promise.allSettled(
      clients.map((client) =>
        sendEmail({
          html: emailFrame({
            brand: emailBrand(site),
            content: `<p ${P}>${escapeHtml(intro)}.</p><blockquote style="margin:0 0 20px;padding:14px 18px;background:${EMAIL_TINT};border-left:3px solid ${EMAIL_RULE};font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:${EMAIL_INK}">${commentBodyHtml(body)}</blockquote>${button(url, "Open your shared brand")}`,
            kicker: "Logo feedback",
            preheader: `${intro}.`,
            title,
          }),
          replyTo: site.defaultAdminEmail,
          subject: `${title} · ${kit[0].name}`,
          text: `${intro}.\n\n${commentBodyText(body)}\n\nOpen your shared brand: ${url}`,
          to: client.email,
        })
      )
    );
    const emailed =
      deliveries.length > 0 &&
      deliveries.every((delivery) => delivery.status === "fulfilled");
    if (!emailed) {
      console.error("Logo comment email failed");
    }
    return { body: { emailed, id: rows[0].id }, status: 201 };
  }
  return { body: { id: rows[0].id }, status: 201 };
};

/** Answers a comment: a reply in the same kit and section. */
const reply = async (
  sql: Sql,
  kitId: string,
  parentId: string,
  input: Record<string, unknown>,
  email: string
): Promise<Out> => {
  const body = normalizeCommentBody(input.body);
  if (!body) {
    return { body: { error: "Write a reply first" }, status: 400 };
  }
  const [parent] = (await sql`
    SELECT c.id, c.anchor, c.section, k.name AS kit_name, u.email AS client_email
    FROM brand_kit_comments c
    JOIN brand_kits k ON k.id = c.kit_id
    LEFT JOIN users u ON u.id = c.user_id
    WHERE c.id = ${parentId} AND c.kit_id = ${kitId} AND c.parent_id IS NULL
    LIMIT 1
  `) as {
    anchor: string;
    client_email: string | null;
    id: string;
    kit_name: string;
    section: string;
  }[];
  if (!parent) {
    return { body: { error: "Comment not found" }, status: 404 };
  }
  const [made] = (await sql`
    INSERT INTO brand_kit_comments
      (kit_id, parent_id, section, anchor, author, body)
    SELECT kit_id, id, section, anchor, ${authorOf(email)}, ${body}
    FROM brand_kit_comments
    WHERE id = ${parentId} AND kit_id = ${kitId} AND parent_id IS NULL
    RETURNING id
  `) as { id: string }[];
  if (!made) {
    return { body: { error: "Comment not found" }, status: 404 };
  }
  let emailed = false;
  if (parent.client_email) {
    const site = getSite();
    const isLogoComment = parent.section === LOGO_COMMENT_SECTION;
    const subject = isLogoComment ? "logo option" : "deliverable";
    // The client area's own addresses (components/client/clientSections.ts).
    const page = isLogoComment ? "logos" : "deliverables";
    const url = `https://${site.domain}/shared/${encodeURIComponent(kitId)}/${page}`;
    const title = `A reply on your ${subject}`;
    const replyIntro = `${site.ownerName} replied to a comment on a ${subject}`;
    try {
      await sendEmail({
        html: emailFrame({
          brand: emailBrand(site),
          content: `<p ${P}>${escapeHtml(replyIntro)} from <strong>${escapeHtml(parent.kit_name)}</strong>.</p><blockquote style="margin:0 0 20px;padding:14px 18px;background:${EMAIL_TINT};border-left:3px solid ${EMAIL_RULE};font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:${EMAIL_INK}">${commentBodyHtml(body)}</blockquote>${button(url, "Open your shared brand")}`,
          kicker: "Comment reply",
          preheader: `${replyIntro}.`,
          title,
        }),
        replyTo: site.defaultAdminEmail,
        subject: `${title} · ${parent.kit_name}`,
        text: `${replyIntro} from ${parent.kit_name}.\n\n${commentBodyText(body)}\n\nOpen your shared brand: ${url}`,
        to: parent.client_email,
      });
      emailed = true;
    } catch (error) {
      console.error("Deliverable reply email failed", error);
    }
  }
  return { body: { emailed, id: made.id }, status: 201 };
};

/**
 * Adds, replies to, resolves or deletes a comment, by `input.comment`.
 * `userId` is kept on a new comment, so its thread can be shown to them alone.
 */
export const kitCommentAction = async (
  sql: Sql,
  kitId: string,
  input: Record<string, unknown>,
  email: string,
  userId: string | null = null
): Promise<Out> => {
  if (input.comment === "add") {
    return await addComment(sql, kitId, input, email, userId);
  }
  const id = typeof input.id === "string" ? input.id : "";
  if (!UUID.test(id)) {
    return { body: { error: "A comment id is required" }, status: 400 };
  }
  if (input.comment === "reply") {
    return await reply(sql, kitId, id, input, email);
  }
  if (input.comment === "resolve") {
    const rows = (await sql`
      UPDATE brand_kit_comments SET resolved = ${input.resolved !== false}
      WHERE id = ${id} AND kit_id = ${kitId}
      RETURNING id
    `) as { id: string }[];
    return rows[0] ? OK : { body: { error: "Comment not found" }, status: 404 };
  }
  if (input.comment === "delete") {
    await sql`
      DELETE FROM brand_kit_comments WHERE id = ${id} AND kit_id = ${kitId}
    `;
    return OK;
  }
  return { body: { error: "Unknown comment action" }, status: 400 };
};
