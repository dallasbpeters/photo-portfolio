import type { BoardItem } from "../types";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/**
 * A board's visitor edits and version history (api/boards/[id]/history.ts).
 * The board is named by id (the owner) or published slug (a visitor).
 */

export interface BoardVersion {
  author: string;
  createdAt: string;
  id: string;
  itemCount: number;
  note: string | null;
  source: "owner" | "restore" | "visitor";
  updatedAt: string;
}

export interface VisitorChange {
  itemId: string;
  propId: string;
  value: string;
}

const PASS_KEY = (board: string) => `board-edit-pass:${board}`;

const url = (board: string, query = "") =>
  `${apiBase()}/api/boards/${encodeURIComponent(board)}/history${query}`;

const call = async <T>(
  board: string,
  init: { body?: unknown; query?: string } = {}
): Promise<T> => {
  const res = await fetch(url(board, init.query), {
    ...(init.body === undefined
      ? { headers: jsonHeaders() }
      : {
          body: JSON.stringify(init.body),
          headers: jsonHeaders(),
          method: "POST",
        }),
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, "Could not do that"));
  }
  return (await res.json()) as T;
};

/** The pass this browser holds for editing a board, if any. */
export const boardPass = (board: string): string | null => {
  try {
    return localStorage.getItem(PASS_KEY(board));
  } catch {
    return null;
  }
};

const keepPass = (board: string, pass: string | null) => {
  try {
    if (pass) {
      localStorage.setItem(PASS_KEY(board), pass);
    } else {
      localStorage.removeItem(PASS_KEY(board));
    }
  } catch {
    // Not kept: the password is asked for again next visit.
  }
};

export const boardHistoryApi = {
  /** Whether visitors may edit this published board. False if it can't say. */
  editable: async (board: string): Promise<boolean> => {
    try {
      return (await call<{ editable: boolean }>(board, { query: "?part=edit" }))
        .editable;
    } catch {
      return false;
    }
  },
  forgetPass: (board: string) => keepPass(board, null),
  restore: (board: string, versionId: string) =>
    call<{ updatedAt: string }>(board, {
      body: { action: "restore", versionId },
    }),
  save: (board: string, author: string, changes: VisitorChange[]) =>
    call<{ applied: number; updatedAt: string }>(board, {
      body: { action: "save", author, changes, pass: boardPass(board) },
    }),
  setPassword: (board: string, password: string | null) =>
    call<{ editable: boolean }>(board, {
      body: { action: "password", password },
    }),
  unlock: async (board: string, password: string): Promise<void> => {
    const { pass } = await call<{ pass: string }>(board, {
      body: { action: "unlock", password },
    });
    keepPass(board, pass);
  },
  versionItems: (board: string, versionId: string) =>
    call<{ items: BoardItem[] }>(board, {
      query: `?version=${encodeURIComponent(versionId)}`,
    }),
  versions: (board: string) =>
    call<{ editable: boolean; versions: BoardVersion[] }>(board, {
      query: "?part=versions",
    }),
};
