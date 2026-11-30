import type { UIMessage } from "ai";
import type { MemoryNote, ThreadSummary } from "../../config/agentMemory";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/**
 * The canvas agent's memory of a board and its saved conversations
 * (api/boards/agent-history.ts). The owner only.
 */

const url = (board: string, thread?: string) => {
  const q = new URLSearchParams({ board });
  if (thread) {
    q.set("thread", thread);
  }
  return `${apiBase()}/api/boards/agent-history?${q}`;
};

const send = async <T>(
  method: string,
  address: string,
  body: unknown,
  fallback: string
): Promise<T> => {
  const res = await fetch(address, {
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: "no-store",
    headers: jsonHeaders(),
    method,
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

export const agentHistoryApi = {
  forget: (board: string, noteId: string) =>
    send<{ removed: number }>(
      "POST",
      url(board),
      { board, forget: noteId },
      "Could not remove the note"
    ),
  list: (board: string) =>
    send<{ memory: MemoryNote[]; threads: ThreadSummary[] }>(
      "GET",
      url(board),
      undefined,
      "Could not load the past chats"
    ),
  read: (board: string, thread: string) =>
    send<{ thread: { id: string; messages: UIMessage[]; title: string } }>(
      "GET",
      url(board, thread),
      undefined,
      "Could not open that chat"
    ),
  remember: (board: string, note: string, replaces?: string) =>
    send<{ note: MemoryNote }>(
      "POST",
      url(board),
      { board, remember: note, ...(replaces ? { replaces } : {}) },
      "Could not keep the note"
    ),
  remove: (board: string, thread: string) =>
    send<{ ok: boolean }>(
      "DELETE",
      url(board, thread),
      undefined,
      "Could not remove that chat"
    ),
  save: (board: string, thread: string | null, messages: UIMessage[]) =>
    send<{ id: string }>(
      "PUT",
      url(board),
      { board, messages, ...(thread ? { thread } : {}) },
      "Could not keep the chat"
    ),
};
