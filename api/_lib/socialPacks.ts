import crypto from "node:crypto";
import { put } from "@vercel/blob";
import type { ClientPack } from "../../config/clientBrand.js";
import {
  cleanPackBrand,
  cleanPackFiles,
  cleanPackNote,
  cleanPackTitle,
  isPackToken,
  type PackFile,
  type PackSummary,
  type SocialPack,
} from "../../config/socialPack.js";
import { blobToken } from "./blobToken.js";
import type { getSql } from "./db.js";
import { zipSync } from "./zip.js";

/**
 * Social packs (patch 056), served through existing endpoints so the project
 * stays under Vercel's function limit:
 *
 *   GET  /api/boards?pack=<token>                       public, the pack
 *   POST /api/boards/<id>/export {action:"pack", ...}   owner, make one
 *   POST /api/boards/<id>/export {action:"packs"}       owner, list them
 *   POST /api/boards/<id>/export {action:"revokePack", token}
 *
 * The PNGs are drawn in the editor and uploaded there; this stores where they
 * are and, once, packs them into a zip so "Download all" is one file.
 */

type Sql = ReturnType<typeof getSql>;

interface PackRow {
  brand: unknown;
  created_at: string | Date;
  files: unknown;
  note: string;
  title: string;
  token: string;
  zip_url: string | null;
}

const iso = (v: string | Date): string =>
  v instanceof Date ? v.toISOString() : String(v);

/** Twenty-two characters of base64url: unguessable, and short enough to send. */
const newToken = (): string => crypto.randomBytes(16).toString("base64url");

/** Every file in one archive, in the store; null when none could be read. */
const zipOf = async (files: PackFile[], token: string) => {
  const entries = await Promise.all(
    files.map(async (file) => {
      const response = await fetch(file.url);
      return response.ok
        ? {
            bytes: new Uint8Array(await response.arrayBuffer()),
            name: file.name,
          }
        : null;
    })
  );
  const kept = entries.filter((e): e is NonNullable<typeof e> => Boolean(e));
  if (kept.length === 0) {
    return null;
  }
  const blob = await put(`boards/packs/${token}.zip`, zipSync(kept), {
    access: "public",
    addRandomSuffix: true,
    contentType: "application/zip",
    token: blobToken(),
  });
  return blob.url;
};

export const createPack = async (
  sql: Sql,
  boardId: string,
  body: Record<string, unknown>
): Promise<{ error: string; status: number } | { token: string }> => {
  const files = cleanPackFiles(body.files);
  if (files.length === 0) {
    return { error: "A pack needs at least one size", status: 400 };
  }
  const boards = (await sql`
    SELECT id FROM boards WHERE id::text = ${boardId} LIMIT 1
  `) as { id: string }[];
  const [board] = boards;
  if (!board) {
    return { error: "Board not found", status: 404 };
  }
  const token = newToken();
  // A zip that fails to build is not a pack that fails: every file still
  // downloads on its own, and the page says so.
  const zipUrl = await zipOf(files, token).catch((e: unknown) => {
    console.error("social pack zip", e);
    return null;
  });
  await sql`
    INSERT INTO social_packs (token, board_id, title, note, brand, files, zip_url)
    VALUES (
      ${token}, ${board.id}, ${cleanPackTitle(body.title)},
      ${cleanPackNote(body.note)},
      ${JSON.stringify(cleanPackBrand(body.brand))}::jsonb,
      ${JSON.stringify(files)}::jsonb, ${zipUrl}
    )
  `;
  return { token };
};

/** The pack a link opens; null when there is none or it was revoked. */
export const packByToken = async (
  sql: Sql,
  token: unknown
): Promise<SocialPack | null> => {
  if (!isPackToken(token)) {
    return null;
  }
  const rows = (await sql`
    SELECT token, title, note, brand, files, zip_url, created_at
    FROM social_packs
    WHERE token = ${token} AND revoked_at IS NULL
    LIMIT 1
  `) as PackRow[];
  const [row] = rows;
  if (!row) {
    return null;
  }
  return {
    brand: cleanPackBrand(row.brand),
    createdAt: iso(row.created_at),
    // Cleaned on the way out too: the size facts follow SOCIAL_SIZES, so a
    // size renamed since still reads with its current name.
    files: cleanPackFiles(row.files),
    note: row.note,
    title: row.title,
    token: row.token,
    zipUrl: row.zip_url,
  };
};

/** The live packs made from any of these boards, newest first. */
export const packsOfBoards = async (
  sql: Sql,
  boardIds: readonly string[]
): Promise<ClientPack[]> => {
  if (boardIds.length === 0) {
    return [];
  }
  const rows = (await sql`
    SELECT token, title, created_at, zip_url,
           jsonb_array_length(files) AS count
    FROM social_packs
    WHERE revoked_at IS NULL AND board_id::text = ANY(${[...boardIds]}::text[])
    ORDER BY created_at DESC
    LIMIT 50
  `) as (Pick<PackRow, "created_at" | "title" | "token" | "zip_url"> & {
    count: number;
  })[];
  return rows.map((row) => ({
    count: Number(row.count),
    createdAt: iso(row.created_at),
    title: row.title,
    token: row.token,
    zipUrl: row.zip_url,
  }));
};

export const listPacks = async (
  sql: Sql,
  boardId: string
): Promise<PackSummary[]> => {
  const rows = (await sql`
    SELECT token, title, created_at, revoked_at,
           jsonb_array_length(files) AS count
    FROM social_packs
    WHERE board_id::text = ${boardId}
    ORDER BY created_at DESC
    LIMIT 50
  `) as {
    count: number;
    created_at: string | Date;
    revoked_at: string | Date | null;
    title: string;
    token: string;
  }[];
  return rows.map((row) => ({
    count: Number(row.count),
    createdAt: iso(row.created_at),
    revoked: row.revoked_at !== null,
    title: row.title,
    token: row.token,
  }));
};

/** Stops a link opening. The files stay, so nothing already saved breaks. */
export const revokePack = async (
  sql: Sql,
  boardId: string,
  token: unknown
): Promise<boolean> => {
  if (!isPackToken(token)) {
    return false;
  }
  const rows = (await sql`
    UPDATE social_packs SET revoked_at = now()
    WHERE token = ${token} AND board_id::text = ${boardId}
      AND revoked_at IS NULL
    RETURNING token
  `) as { token: string }[];
  return rows.length > 0;
};
