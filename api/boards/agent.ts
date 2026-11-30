import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { UIMessage } from "ai";
import { memoryPrompt } from "../../config/agentMemory.js";
import type { AgentMode } from "../../config/canvasAgent.js";
import { listThreads, readMemory } from "../_lib/agentHistory.js";
import { getBearerUser } from "../_lib/auth.js";
import {
  accessOfBoard,
  boardPassValid,
  isOpenBoard,
} from "../_lib/boardVisitorEdit.js";
import {
  callerOf,
  conversationProblem,
  isRateLimited,
  recordCall,
  streamAgentReply,
  visitorLimit,
} from "../_lib/canvasAgent.js";
import { handleCors } from "../_lib/cors.js";
import { getSql } from "../_lib/db.js";
import { parseJsonBody } from "../_lib/parseBody.js";
import { withRequestIdentity } from "../_lib/requestIdentity.js";

/**
 * The canvas agent (config/canvasAgent.ts), one step at a time.
 *
 *   POST { board, mode: "owner" | "visitor", messages, pass? }
 *     → the AI SDK's UI message stream
 *
 * The board runs the tool calls in `content` and posts the conversation again
 * with their results, until Claude stops asking for tools. The owner gets the
 * whole tool set; a visitor gets only the fields the board's frames expose,
 * on a published board open for edits, and within a per-minute and per-day
 * limit (db/patches/055).
 */

type Sql = ReturnType<typeof getSql>;

interface BoardRow {
  edit_access: unknown;
  id: string;
  is_public: boolean;
}

const boardFor = async (sql: Sql, key: string): Promise<BoardRow | null> => {
  const rows = (await sql`
    SELECT id, is_public, edit_access FROM boards
    WHERE id::text = ${key} OR slug = ${key}
    LIMIT 1
  `) as BoardRow[];
  return rows[0] ?? null;
};

/** Why a visitor may not use the agent on this board, or null. */
const visitorRefusal = (board: BoardRow, pass: unknown): string | null => {
  const open = isOpenBoard(board.edit_access);
  const access = accessOfBoard(board.edit_access);
  if (!(board.is_public && (open || access))) {
    return "This board isn't open for edits";
  }
  if (access && !boardPassValid(pass, board.id, access)) {
    return "Enter the board's password first";
  }
  return null;
};

const respond = async (req: VercelRequest, res: VercelResponse) => {
  if (handleCors(req, res)) {
    return;
  }
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const body = parseJsonBody(req.body);
  const mode: AgentMode = body.mode === "owner" ? "owner" : "visitor";
  const key = typeof body.board === "string" ? body.board : "";
  const problem = conversationProblem(body.messages);
  if (!key || problem) {
    return res.status(400).json({ error: problem ?? "A board is required" });
  }
  const owner = getBearerUser(req.headers.authorization);
  if (mode === "owner" && !owner) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const sql = getSql();
  const board = await boardFor(sql, key);
  if (!(board && (board.is_public || owner))) {
    return res.status(404).json({ error: "Board not found" });
  }
  const caller = mode === "owner" ? "owner" : callerOf(req.headers);
  if (mode === "visitor") {
    const refused =
      visitorRefusal(board, body.pass) ??
      (await visitorLimit(sql, board.id, caller));
    if (refused) {
      return res.status(403).json({ error: refused });
    }
  }
  return answer(res, sql, {
    boardId: board.id,
    caller,
    messages: body.messages as UIMessage[],
    mode,
  });
};

/**
 * What the owner's agent already knows about the board: its notes and the
 * names of earlier chats. Empty for a visitor, whose chats are not kept, and
 * when the store cannot be read, so a memory fault never stops an answer.
 */
const memoryFor = async (mode: AgentMode, boardId: string) => {
  if (mode !== "owner") {
    return "";
  }
  try {
    const [notes, threads] = await Promise.all([
      readMemory(boardId),
      listThreads(boardId),
    ]);
    return memoryPrompt(notes, threads);
  } catch (e) {
    console.error("[canvas agent] could not read the board's memory", e);
    return "";
  }
};

interface AgentCall {
  boardId: string;
  caller: string;
  messages: UIMessage[];
  mode: AgentMode;
}

/** Streams one reply, and records what it cost once it has finished. */
const answer = async (res: VercelResponse, sql: Sql, call: AgentCall) => {
  const { boardId, caller, messages, mode } = call;
  const memory = await memoryFor(mode, boardId);
  try {
    await streamAgentReply({
      memory,
      messages,
      mode,
      onUsage: (usage) =>
        recordCall(sql, { boardId, caller, mode, usage }).catch(
          (e: unknown) => {
            console.error("[canvas agent] could not record the call", e);
          }
        ),
      response: res,
    });
  } catch (e) {
    console.error("[canvas agent]", e);
    if (res.headersSent) {
      return;
    }
    const status = isRateLimited(e) ? 429 : 502;
    return res.status(status).json({
      error:
        status === 429
          ? "Claude is busy. Try again in a moment."
          : "The assistant could not answer just now. Try again in a moment.",
    });
  }
};

export default function handler(req: VercelRequest, res: VercelResponse) {
  return withRequestIdentity(req.headers, () => respond(req, res)).catch(
    (e: unknown) => {
      console.error("[canvas agent]", e);
      if (!res.headersSent) {
        res.status(500).json({
          error: "Could not do that just now. Try again in a moment.",
        });
      }
    }
  );
}
