import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getBearerUser } from "../../_lib/auth.js";
import {
  listVersions,
  restoreVersion,
  versionItems,
} from "../../_lib/boardVersions.js";
import {
  accessOfBoard,
  applyVisitorChanges,
  boardPassValid,
  cleanAuthor,
  isOpenBoard,
  parseChanges,
  unlockBoard,
} from "../../_lib/boardVisitorEdit.js";
import { handleCors } from "../../_lib/cors.js";
import { getSql } from "../../_lib/db.js";
import { parseJsonBody } from "../../_lib/parseBody.js";
import { hashPassword, passwordProblem } from "../../_lib/reviewAccess.js";

/**
 * A board's visitor edits and version history (db/patches/054).
 *
 *   GET  ?part=edit         anyone, a published board: may visitors edit it
 *   GET  ?part=versions     the owner: the history, newest first
 *   GET  ?version=<id>      the owner: one version's items
 *   POST unlock             a visitor's password, for a pass
 *   POST save               a visitor's changes, with their pass and name
 *   POST password           the owner sets the edit password, or clears it
 *   POST open               the owner lets anyone with the link edit, or not
 *   POST restore            the owner puts a version back
 *
 * The board is named by id or by its published slug, as the board route does.
 */

type Sql = ReturnType<typeof getSql>;

interface Row {
  edit_access: unknown;
  id: string;
  is_public: boolean;
}

const boardFor = async (sql: Sql, key: string): Promise<Row | null> => {
  const rows = (await sql`
    SELECT id, is_public, edit_access FROM boards
    WHERE id::text = ${key} OR slug = ${key}
    LIMIT 1
  `) as Row[];
  return rows[0] ?? null;
};

const updatedAtOf = async (sql: Sql, id: string) =>
  (
    (await sql`SELECT updated_at FROM boards WHERE id = ${id}`) as {
      updated_at: Date | string;
    }[]
  )[0]?.updated_at;

async function ownerGet(sql: Sql, board: Row, req: VercelRequest) {
  const version =
    typeof req.query.version === "string" ? req.query.version : null;
  if (version) {
    const items = await versionItems(sql, board.id, version);
    return items
      ? { body: { items }, status: 200 }
      : { body: { error: "Version not found" }, status: 404 };
  }
  return {
    body: {
      editable: accessOfBoard(board.edit_access) !== null,
      open: isOpenBoard(board.edit_access),
      versions: await listVersions(sql, board.id),
    },
    status: 200,
  };
}

async function visitorPost(
  sql: Sql,
  board: Row,
  body: Record<string, unknown>
) {
  const open = isOpenBoard(board.edit_access);
  const access = accessOfBoard(board.edit_access);
  if (!(board.is_public && (open || access))) {
    return { body: { error: "This board isn't open for edits" }, status: 403 };
  }
  if (!access) {
    return await saveVisitor(sql, board, body);
  }
  if (body.action === "unlock") {
    const pass = unlockBoard(body.password, board.id, access);
    return pass
      ? { body: { pass }, status: 200 }
      : { body: { error: "That password isn't right" }, status: 401 };
  }
  if (!boardPassValid(body.pass, board.id, access)) {
    return { body: { error: "Enter the board's password first" }, status: 401 };
  }
  return await saveVisitor(sql, board, body);
}

/** A visitor's changes, once they may make them. */
async function saveVisitor(
  sql: Sql,
  board: Row,
  body: Record<string, unknown>
) {
  const author = cleanAuthor(body.author);
  if (!author) {
    return { body: { error: "Say who is making the change" }, status: 400 };
  }
  const applied = await applyVisitorChanges(
    sql,
    board.id,
    author,
    parseChanges(body.changes)
  );
  return {
    body: { applied, updatedAt: await updatedAtOf(sql, board.id) },
    status: 200,
  };
}

async function ownerPost(sql: Sql, board: Row, body: Record<string, unknown>) {
  if (body.action === "open") {
    const on = body.open === true;
    await sql`
      UPDATE boards
      SET edit_access = ${on ? JSON.stringify({ open: true }) : null}::jsonb
      WHERE id = ${board.id}
    `;
    return { body: { editable: false, open: on }, status: 200 };
  }
  if (body.action === "password") {
    if (body.password === null) {
      await sql`UPDATE boards SET edit_access = NULL WHERE id = ${board.id}`;
      return { body: { editable: false }, status: 200 };
    }
    const password = typeof body.password === "string" ? body.password : "";
    const problem = passwordProblem(password);
    if (problem) {
      return { body: { error: problem }, status: 400 };
    }
    await sql`
      UPDATE boards SET edit_access = ${JSON.stringify(hashPassword(password))}::jsonb
      WHERE id = ${board.id}
    `;
    return { body: { editable: true }, status: 200 };
  }
  if (body.action === "restore" && typeof body.versionId === "string") {
    const done = await restoreVersion(sql, board.id, body.versionId, "Owner");
    return done
      ? {
          body: { updatedAt: await updatedAtOf(sql, board.id) },
          status: 200,
        }
      : { body: { error: "Version not found" }, status: 404 };
  }
  return { body: { error: "Unknown action" }, status: 400 };
}

/** The actions only the board's owner may take. */
const OWNER_ACTIONS = new Set(["open", "password", "restore"]);

/** What a visitor's page needs: may they edit, and without a password? */
const editStateOf = (board: Row) => {
  const open = isOpenBoard(board.edit_access);
  return {
    editable:
      board.is_public && (open || accessOfBoard(board.edit_access) !== null),
    open: board.is_public && open,
  };
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) {
    return;
  }
  const raw = req.query.id;
  const key = Array.isArray(raw) ? raw[0] : raw;
  if (!key) {
    return res.status(400).json({ error: "A board is required" });
  }
  const owner = getBearerUser(req.headers.authorization);
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const sql = getSql();
    const board = await boardFor(sql, key);
    if (!(board && (board.is_public || owner))) {
      return res.status(404).json({ error: "Board not found" });
    }
    if (req.method === "GET") {
      if (req.query.part === "edit") {
        return res.status(200).json(editStateOf(board));
      }
      if (!owner) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const out = await ownerGet(sql, board, req);
      return res.status(out.status).json(out.body);
    }
    if (req.method === "POST") {
      const body = parseJsonBody(req.body);
      const ownerAction = OWNER_ACTIONS.has(String(body.action));
      if (ownerAction && !owner) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const out = ownerAction
        ? await ownerPost(sql, board, body)
        : await visitorPost(sql, board, body);
      return res.status(out.status).json(out.body);
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error("[board history]", e);
    return res
      .status(500)
      .json({ error: "Could not do that just now. Try again in a moment." });
  }
}
