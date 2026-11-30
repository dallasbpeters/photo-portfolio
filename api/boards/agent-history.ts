import { randomUUID } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { withNote } from "../../config/agentMemory.js";
import {
  deleteThread,
  isUuid,
  listThreads,
  readMemory,
  readThread,
  saveThread,
  threadProblem,
  writeMemory,
} from "../_lib/agentHistory.js";
import { getBearerUser } from "../_lib/auth.js";
import { handleCors } from "../_lib/cors.js";
import { getSql } from "../_lib/db.js";
import { parseJsonBody } from "../_lib/parseBody.js";
import { withRequestIdentity } from "../_lib/requestIdentity.js";

/**
 * The canvas agent's memory of a board, and its saved conversations
 * (db/patches/058). The owner only.
 *
 *   GET    ?board                    → { memory, threads }
 *   GET    ?board&thread             → { thread: { id, title, messages } }
 *   PUT    { board, thread?, messages } → { id }   keep a conversation
 *   POST   { board, remember, replaces? } → { note }  write a note
 *   POST   { board, forget }          → { removed }  remove a note
 *   DELETE ?board&thread              → { ok }      remove a conversation
 */

const boardExists = async (id: string): Promise<boolean> => {
  const rows = (await getSql()`
    SELECT 1 FROM boards WHERE id = ${id} LIMIT 1
  `) as unknown[];
  return rows.length > 0;
};

const first = (value: unknown): string =>
  String(Array.isArray(value) ? value[0] : (value ?? ""));

const readHistory = async (
  res: VercelResponse,
  board: string,
  thread: string
) => {
  if (thread) {
    const found = isUuid(thread) ? await readThread(board, thread) : null;
    if (!found) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    return res.status(200).json({ thread: found });
  }
  const [memory, threads] = await Promise.all([
    readMemory(board),
    listThreads(board),
  ]);
  return res.status(200).json({ memory, threads });
};

const memoryChange = async (
  res: VercelResponse,
  board: string,
  body: Record<string, unknown>
) => {
  const notes = await readMemory(board);
  if (typeof body.forget === "string") {
    const kept = notes.filter((n) => n.id !== body.forget);
    await writeMemory(board, kept);
    return res.status(200).json({ removed: notes.length - kept.length });
  }
  if (typeof body.remember !== "string") {
    return res.status(400).json({ error: "Give remember or forget" });
  }
  const replaces =
    typeof body.replaces === "string" ? body.replaces : undefined;
  try {
    const id = `n${randomUUID().slice(0, 8)}`;
    const next = withNote(
      notes,
      body.remember,
      id,
      new Date().toISOString(),
      replaces
    );
    await writeMemory(board, next);
    return res
      .status(200)
      .json({ note: next.find((n) => n.id === (replaces ?? id)) });
  } catch (e) {
    return res
      .status(400)
      .json({ error: e instanceof Error ? e.message : "Not kept" });
  }
};

const respond = async (req: VercelRequest, res: VercelResponse) => {
  if (handleCors(req, res)) {
    return;
  }
  res.setHeader("Cache-Control", "private, no-store");
  if (!getBearerUser(req.headers.authorization)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const body = parseJsonBody(req.body);
  const board = first(req.query.board) || first(body.board);
  if (!(isUuid(board) && (await boardExists(board)))) {
    return res.status(404).json({ error: "Board not found" });
  }
  const thread = first(req.query.thread) || first(body.thread);

  if (req.method === "GET") {
    return readHistory(res, board, thread);
  }
  if (req.method === "PUT") {
    const problem = threadProblem(body.messages);
    if (problem) {
      return res.status(400).json({ error: problem });
    }
    const id = await saveThread(
      board,
      isUuid(thread) ? thread : null,
      body.messages as unknown[]
    );
    return res.status(200).json({ id });
  }
  if (req.method === "POST") {
    return memoryChange(res, board, body);
  }
  if (req.method === "DELETE" && isUuid(thread)) {
    await deleteThread(board, thread);
    return res.status(200).json({ ok: true });
  }
  res.setHeader("Allow", "GET, PUT, POST, DELETE");
  return res.status(405).json({ error: "Method not allowed" });
};

export default function handler(req: VercelRequest, res: VercelResponse) {
  return withRequestIdentity(req.headers, () => respond(req, res)).catch(
    (e: unknown) => {
      console.error("[agent history]", e);
      if (!res.headersSent) {
        res.status(500).json({
          error: "Could not do that just now. Try again in a moment.",
        });
      }
    }
  );
}
