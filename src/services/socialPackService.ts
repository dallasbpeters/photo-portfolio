import type {
  PackFile,
  PackSummary,
  SocialPack,
} from "../../config/socialPack";
import type { SocialBrand } from "../../config/socialPreview";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/** Social packs: made and listed by the owner, opened by a client's link. */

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

/** The address a client opens, on this site. */
export const packLink = (token: string): string =>
  `${window.location.origin}/pack/${token}`;

export const socialPacksApi = {
  create: (
    boardId: string,
    pack: {
      brand: SocialBrand | null;
      files: Omit<PackFile, "group" | "h" | "label" | "w">[];
      note: string;
      title: string;
    }
  ): Promise<{ token: string }> =>
    action(boardId, { action: "pack", ...pack }, "Couldn't save the pack"),

  /** Public: no sign-in, the token is the key. */
  get: async (token: string): Promise<SocialPack> => {
    const res = await fetch(
      `${apiBase()}/api/boards?pack=${encodeURIComponent(token)}`
    );
    if (!res.ok) {
      throw new Error(await readPageError(res, "This link isn't available"));
    }
    return (await res.json()) as SocialPack;
  },

  list: (boardId: string): Promise<PackSummary[]> =>
    action(boardId, { action: "packs" }, "Couldn't load the links"),

  revoke: (boardId: string, token: string): Promise<{ ok: true }> =>
    action(
      boardId,
      { action: "revokePack", token },
      "Couldn't turn the link off"
    ),
};
