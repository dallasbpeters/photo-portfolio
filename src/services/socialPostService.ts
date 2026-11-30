import type {
  PinBoard,
  SocialAccounts,
  SocialPost,
  SocialPostRequest,
} from "../../config/socialPost";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/**
 * Posting to the owner's social accounts through Zernio
 * (api/_lib/socialPosts.ts), through
 * the board's export endpoint like the social packs.
 */

const action = async <T>(
  boardId: string,
  body: Record<string, unknown>,
  fallback: string
): Promise<T> => {
  const res = await fetch(`${apiBase()}/api/boards/${boardId}/export`, {
    body: JSON.stringify(body),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

export const socialPostsApi = {
  accounts: (boardId: string): Promise<SocialAccounts> =>
    action(
      boardId,
      { action: "socialAccounts" },
      "Couldn't read the linked accounts"
    ),

  /** The boards a Pinterest account can pin to. */
  boards: (boardId: string, accountId: string): Promise<PinBoard[]> =>
    action(
      boardId,
      { accountId, action: "socialBoards" },
      "Couldn't read the Pinterest boards"
    ),

  cancel: (boardId: string, id: string): Promise<{ post: SocialPost }> =>
    action(boardId, { action: "socialCancel", id }, "Couldn't cancel it"),

  list: (boardId: string): Promise<SocialPost[]> =>
    action(boardId, { action: "socialPosts" }, "Couldn't load the posts"),

  send: (
    boardId: string,
    frameId: string,
    request: SocialPostRequest
  ): Promise<{ posts: SocialPost[] }> =>
    action(
      boardId,
      { action: "socialPost", frameId, ...request },
      "Couldn't post"
    ),
};
