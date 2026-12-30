import { boardUrl, jsonHeaders, readPageError } from "./portfolioService";

/**
 * Keeps the kits and client designs pointing at a frame when it moves to
 * another board or is deleted (api/_lib/frameRefs.ts).
 */
const post = async (
  boardId: string,
  body: Record<string, unknown>,
  fallback: string
): Promise<{ decks: number; kits: number }> => {
  const res = await fetch(`${boardUrl(boardId)}?part=frames`, {
    body: JSON.stringify(body),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as { decks: number; kits: number };
};

export const frameRefsApi = {
  /**
   * Off every kit and client page: the frames no longer on the board, or
   * all of it when the board is gone. The server checks which really are.
   */
  forget: (boardId: string, itemIds: string[] = []) =>
    post(
      boardId,
      { action: "forget", itemIds },
      "Couldn't take the frames off the kits"
    ),
  /** The frames moved from `from` to `to`, each old id to its new one. */
  moved: (from: string, to: string, ids: Record<string, string>) =>
    post(
      from,
      { action: "moved", ids, to },
      "Couldn't point the kits at the moved frames"
    ),
};
