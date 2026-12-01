import crypto from "node:crypto";
import {
  cleanExpiry,
  cleanPickLimit,
  cleanText,
  type Gallery,
  type GalleryShare,
  isExpired,
  isGalleryToken,
  MAX_CLIENT_NAME,
  MAX_CLIENT_NOTE,
  MAX_GALLERY_MESSAGE,
  MAX_GALLERY_TITLE,
} from "../../config/gallery.js";
import { type CollectionItemRow, rowToItemDto } from "./collections.js";
import type { getSql } from "./db.js";
import { notify } from "./notify.js";
import { cleanEmail } from "./proposals.js";
import {
  accessOf,
  hashPassword,
  passFor,
  passValid,
  passwordMatches,
  passwordProblem,
} from "./reviewAccess.js";

/**
 * Client galleries (patch 061), served through the collections endpoints so
 * the project stays under Vercel's function limit:
 *
 *   GET  /api/collections?gallery=<token>           public, the gallery
 *   POST /api/collections?gallery=<token>           public, { action }:
 *        "unlock" { password } → { pass }
 *        "pick"   { itemId, picked } → { picks }
 *        "submit" { name, email, note } → { submittedAt }
 *   POST /api/collections/<id> { action }           owner:
 *        "share" settings → GalleryShare, "shares" → GalleryShare[],
 *        "updateShare" { token, ...settings }, "revokeShare" { token }
 *
 * The password works as a review's (reviewAccess.ts): a scrypt hash in the
 * row, and a pass the page keeps once it was right, sent as x-review-pass.
 * Changing the password ends every pass given for the old one.
 */

type Sql = ReturnType<typeof getSql>;

export interface ShareRow {
  access: unknown;
  allow_downloads: boolean;
  client_email: string | null;
  client_name: string | null;
  client_note: string | null;
  collection_id: string;
  created_at: string | Date;
  expires_at: string | Date | null;
  id: string;
  last_viewed_at: string | Date | null;
  message: string;
  pick_limit: number | null;
  revoked_at: string | Date | null;
  submitted_at: string | Date | null;
  title: string;
  token: string;
  view_count: number;
}

export interface Answer {
  body: unknown;
  status: number;
}

const iso = (v: string | Date | null): string | null =>
  v === null ? null : new Date(v).toISOString();

const newToken = (): string => crypto.randomBytes(16).toString("base64url");

export const loadShare = async (
  sql: Sql,
  token: string
): Promise<ShareRow | null> => {
  const rows = (await sql`
    SELECT * FROM gallery_shares WHERE token = ${token} LIMIT 1
  `) as ShareRow[];
  return rows[0] ?? null;
};

const picksOf = async (sql: Sql, shareId: string): Promise<string[]> => {
  const rows = (await sql`
    SELECT p.item_id FROM gallery_picks p
    JOIN collection_items i ON i.id = p.item_id
    WHERE p.share_id = ${shareId}
    ORDER BY i.sort_order, i.created_at
  `) as { item_id: string }[];
  return rows.map((r) => r.item_id);
};

export const rowToShare = (row: ShareRow, picks: string[]): GalleryShare => ({
  allowDownloads: row.allow_downloads,
  clientEmail: row.client_email,
  clientName: row.client_name,
  clientNote: row.client_note,
  createdAt: iso(row.created_at) ?? "",
  expiresAt: iso(row.expires_at),
  hasPassword: accessOf({ access: row.access }) !== null,
  lastViewedAt: iso(row.last_viewed_at),
  message: row.message,
  pickLimit: row.pick_limit,
  picks,
  revokedAt: iso(row.revoked_at),
  submittedAt: iso(row.submitted_at),
  title: row.title,
  token: row.token,
  viewCount: Number(row.view_count) || 0,
});

/* ------------------------------------------------------------------ public */

/**
 * Whether a visitor gets in: the link exists, is on, has not expired, and
 * (when it has a password) they carry a pass for it.
 */
export const gate = (
  row: ShareRow | null,
  pass: string | null,
  now = new Date()
): Answer | null => {
  if (!row || row.revoked_at) {
    return { body: { error: "This link isn't available" }, status: 404 };
  }
  if (isExpired(row.expires_at, now)) {
    return { body: { error: "This link has expired" }, status: 410 };
  }
  const access = accessOf({ access: row.access });
  if (access && !passValid(pass, row.id, access)) {
    return { body: { locked: true, title: row.title }, status: 401 };
  }
  return null;
};

export const readGallery = async (
  sql: Sql,
  row: ShareRow,
  { count }: { count: boolean }
): Promise<Gallery> => {
  const [rawItems, picks] = await Promise.all([
    sql`
      SELECT id, url, kind, title, alt, width, height, sort_order, created_at
      FROM collection_items WHERE collection_id = ${row.collection_id}
      ORDER BY sort_order, created_at
    `,
    picksOf(sql, row.id),
  ]);
  const items = rawItems as CollectionItemRow[];
  if (count) {
    await sql`
      UPDATE gallery_shares
      SET view_count = view_count + 1, last_viewed_at = now()
      WHERE id = ${row.id}
    `;
    // Once per link: the first time the client opens it is the news.
    await notify(sql, {
      dedupeKey: `gallery-viewed-${row.id}`,
      email: false,
      kind: "gallery.viewed",
      subjectId: row.collection_id,
      subjectType: "gallery",
      title: `“${row.title}” was opened`,
      url: "/admin/collections",
    });
  }
  return {
    allowDownloads: row.allow_downloads,
    clientName: row.client_name,
    expiresAt: iso(row.expires_at),
    items: items.map(rowToItemDto),
    message: row.message,
    pickLimit: row.pick_limit,
    picks,
    submittedAt: iso(row.submitted_at),
    title: row.title,
  };
};

const unlock = (row: ShareRow, body: Record<string, unknown>): Answer => {
  const access = accessOf({ access: row.access });
  if (!access) {
    return { body: { pass: null }, status: 200 };
  }
  const password = typeof body.password === "string" ? body.password : "";
  if (!(password && passwordMatches(password, access))) {
    return { body: { error: "That isn't the password" }, status: 401 };
  }
  return { body: { pass: passFor(row.id, access) }, status: 200 };
};

const UUID = /^[0-9a-f-]{36}$/i;

const pick = async (
  sql: Sql,
  row: ShareRow,
  body: Record<string, unknown>
): Promise<Answer> => {
  const itemId = typeof body.itemId === "string" ? body.itemId : "";
  if (!UUID.test(itemId)) {
    return { body: { error: "Choose a photo" }, status: 400 };
  }
  if (body.picked === false) {
    await sql`
      DELETE FROM gallery_picks WHERE share_id = ${row.id} AND item_id = ${itemId}
    `;
    return { body: { picks: await picksOf(sql, row.id) }, status: 200 };
  }
  // The limit and the collection are checked in the insert itself, so an
  // item from another collection cannot be picked through this link. (Two
  // taps landing in the same instant could still pass one over the limit;
  // the owner sees the true count, so that is not worth a lock.)
  const added = (await sql`
    INSERT INTO gallery_picks (share_id, item_id)
    SELECT ${row.id}, i.id FROM collection_items i
    WHERE i.id = ${itemId} AND i.collection_id = ${row.collection_id}
      AND (${row.pick_limit}::int IS NULL OR (
        SELECT count(*) FROM gallery_picks WHERE share_id = ${row.id}
      ) < ${row.pick_limit}::int)
    ON CONFLICT DO NOTHING
    RETURNING item_id
  `) as { item_id: string }[];
  const picks = await picksOf(sql, row.id);
  if (added.length === 0 && !picks.includes(itemId)) {
    return row.pick_limit !== null && picks.length >= row.pick_limit
      ? {
          body: {
            error: `You can choose ${row.pick_limit}. Remove one to add this.`,
            picks,
          },
          status: 409,
        }
      : { body: { error: "That photo isn't in this gallery" }, status: 404 };
  }
  return { body: { picks }, status: 200 };
};

const submit = async (
  sql: Sql,
  row: ShareRow,
  body: Record<string, unknown>
): Promise<Answer> => {
  const name = cleanText(body.name, MAX_CLIENT_NAME) || null;
  const email = cleanEmail(body.email);
  const note = cleanText(body.note, MAX_CLIENT_NOTE) || null;
  const rows = (await sql`
    UPDATE gallery_shares SET
      client_name = COALESCE(${name}, client_name),
      client_email = COALESCE(${email}, client_email),
      client_note = ${note},
      submitted_at = now()
    WHERE id = ${row.id}
    RETURNING submitted_at
  `) as { submitted_at: string | Date }[];
  const picks = await picksOf(sql, row.id);
  const who = name ?? row.client_name ?? "Your client";
  await notify(sql, {
    body: note ?? undefined,
    email: true,
    kind: "gallery.submitted",
    meta: { picks: picks.length, token: row.token },
    subjectId: row.collection_id,
    subjectType: "gallery",
    title: `${who} chose ${picks.length} from “${row.title}”`,
    url: "/admin/collections",
  });
  return {
    body: { submittedAt: iso(rows[0]?.submitted_at ?? new Date()) },
    status: 200,
  };
};

/** Everything the public `?gallery=<token>` address answers. */
export const galleryRequest = async (
  sql: Sql,
  {
    body,
    method,
    owner,
    pass,
    token,
  }: {
    body: Record<string, unknown>;
    method: string | undefined;
    owner: boolean;
    pass: string | null;
    token: unknown;
  }
): Promise<Answer> => {
  if (!isGalleryToken(token)) {
    return { body: { error: "This link isn't available" }, status: 404 };
  }
  const row = await loadShare(sql, token);
  if (method === "POST" && body.action === "unlock") {
    const closed = gate(row, null);
    return closed && closed.status !== 401
      ? closed
      : unlock(row as ShareRow, body);
  }
  const closed = gate(row, pass);
  if (closed || !row) {
    return closed ?? { body: { error: "Not found" }, status: 404 };
  }
  if (method === "GET") {
    // The owner checking their own link is not the client opening it.
    return {
      body: await readGallery(sql, row, { count: !owner }),
      status: 200,
    };
  }
  if (method === "POST" && body.action === "pick") {
    return await pick(sql, row, body);
  }
  if (method === "POST" && body.action === "submit") {
    return await submit(sql, row, body);
  }
  return { body: { error: "Method not allowed" }, status: 405 };
};

/* ------------------------------------------------------------------- owner */

const settingsOf = (body: Record<string, unknown>) => ({
  allowDownloads:
    typeof body.allowDownloads === "boolean" ? body.allowDownloads : undefined,
  expiresAt:
    body.expiresAt === undefined ? undefined : cleanExpiry(body.expiresAt),
  message:
    body.message === undefined
      ? undefined
      : cleanText(body.message, MAX_GALLERY_MESSAGE),
  pickLimit:
    body.pickLimit === undefined ? undefined : cleanPickLimit(body.pickLimit),
  title:
    body.title === undefined
      ? undefined
      : cleanText(body.title, MAX_GALLERY_TITLE),
});

/** null for no change, "" to remove, a hash to set; or an error to show. */
const accessChange = (
  password: unknown
): { error: string } | { access: string | null } | null => {
  if (password === undefined) {
    return null;
  }
  if (password === null || password === "") {
    return { access: null };
  }
  if (typeof password !== "string") {
    return { error: "A password is text" };
  }
  const weak = passwordProblem(password);
  return weak
    ? { error: weak }
    : { access: JSON.stringify(hashPassword(password)) };
};

const createShare = async (
  sql: Sql,
  collectionId: string,
  userId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const named = (await sql`
    SELECT name FROM collections WHERE id = ${collectionId}
  `) as { name: string }[];
  if (!named[0]) {
    return { body: { error: "Collection not found" }, status: 404 };
  }
  const s = settingsOf(body);
  const access = accessChange(body.password);
  if (access && "error" in access) {
    return { body: { error: access.error }, status: 400 };
  }
  const rows = (await sql`
    INSERT INTO gallery_shares (
      token, collection_id, title, message, access, expires_at,
      allow_downloads, pick_limit, created_by
    ) VALUES (
      ${newToken()}, ${collectionId}, ${s.title || named[0].name},
      ${s.message ?? ""}, ${access?.access ?? null}::jsonb,
      ${s.expiresAt ?? null}, ${s.allowDownloads ?? true},
      ${s.pickLimit ?? null}, ${userId}
    )
    RETURNING *
  `) as ShareRow[];
  const [row] = rows;
  return row
    ? { body: rowToShare(row, []), status: 201 }
    : { body: { error: "The link was not made" }, status: 500 };
};

const listShares = async (sql: Sql, collectionId: string): Promise<Answer> => {
  const rows = (await sql`
    SELECT s.*, COALESCE(
      (SELECT array_agg(p.item_id ORDER BY i.sort_order, i.created_at)
       FROM gallery_picks p JOIN collection_items i ON i.id = p.item_id
       WHERE p.share_id = s.id), '{}'
    ) AS picks
    FROM gallery_shares s
    WHERE s.collection_id = ${collectionId}
    ORDER BY s.revoked_at IS NOT NULL, s.created_at DESC
  `) as (ShareRow & { picks: string[] })[];
  return { body: rows.map((r) => rowToShare(r, r.picks)), status: 200 };
};

const storedAccess = (row: ShareRow): string | null =>
  row.access === null || row.access === undefined
    ? null
    : JSON.stringify(row.access);

const updateShare = async (
  sql: Sql,
  collectionId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const token = isGalleryToken(body.token) ? body.token : "";
  const row = token ? await loadShare(sql, token) : null;
  if (!row || row.collection_id !== collectionId) {
    return { body: { error: "Link not found" }, status: 404 };
  }
  const s = settingsOf(body);
  const access = accessChange(body.password);
  if (access && "error" in access) {
    return { body: { error: access.error }, status: 400 };
  }
  const revoke = body.action === "revokeShare";
  const rows = (await sql`
    UPDATE gallery_shares SET
      title = ${s.title || row.title},
      message = ${s.message ?? row.message},
      access = ${access ? access.access : storedAccess(row)}::jsonb,
      expires_at = ${s.expiresAt === undefined ? iso(row.expires_at) : s.expiresAt},
      allow_downloads = ${s.allowDownloads ?? row.allow_downloads},
      pick_limit = ${s.pickLimit === undefined ? row.pick_limit : s.pickLimit},
      revoked_at = ${revoke ? new Date().toISOString() : iso(row.revoked_at)}
    WHERE id = ${row.id}
    RETURNING *
  `) as ShareRow[];
  const [saved] = rows;
  return saved
    ? { body: rowToShare(saved, await picksOf(sql, saved.id)), status: 200 }
    : { body: { error: "Link not found" }, status: 404 };
};

export const GALLERY_ACTIONS = new Set([
  "share",
  "shares",
  "updateShare",
  "revokeShare",
]);

/** The owner's POST /api/collections/<id> { action } for links. */
export const galleryOwnerAction = async (
  sql: Sql,
  collectionId: string,
  userId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  switch (body.action) {
    case "share":
      return await createShare(sql, collectionId, userId, body);
    case "shares":
      return await listShares(sql, collectionId);
    default:
      return await updateShare(sql, collectionId, body);
  }
};
