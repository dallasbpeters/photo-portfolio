import type { GuidePost } from "../../config/guideSocialPosts";
import { clientSocialPath } from "../../config/kitSlug";
import type { KitSocial, PinBoard, SocialPost } from "../../config/socialPost";
import type { Board } from "../types";
import type { BrandKit } from "./brandKitService";
import {
  apiBase,
  boardsApi,
  jsonHeaders,
  readPageError,
} from "./portfolioService";

/**
 * A brand kit's social posting through Zernio (api/_lib/socialPosts.ts):
 * the Social posts page's actions on the kit, and the client's public link.
 */

/**
 * The client's link token while their Social posts page is open
 * (SocialPostsPage with ?k=). Set, every action below goes through the
 * client's route instead of the owner's, and needs no login.
 */
let clientToken: string | null = null;
export const setSocialClient = (token: string | null) => {
  clientToken = token;
};

/**
 * The public guide being read with no sign-in (useGuideKit). Its posts'
 * boards are private, so they come through the guide's own route, which
 * serves only the posts' frames.
 */
let publicGuide: string | null = null;
export const setPublicGuide = (slug: string | null) => {
  publicGuide = slug;
};
/** The public guide being read with no sign-in, or null. */
export const publicGuideSlug = () => publicGuide;

const publicGuideBoard = async (slug: string, boardId: string) => {
  const res = await fetch(
    `${apiBase()}/api/brand-kits?guide=${encodeURIComponent(slug)}&board=${encodeURIComponent(boardId)}`
  );
  if (!res.ok) {
    throw new Error(await readPageError(res, "Couldn't load the post"));
  }
  return (await res.json()) as Board;
};

const clientCall = async <T>(
  token: string,
  body: Record<string, unknown>,
  fallback: string
): Promise<T> => {
  const res = await fetch(
    `${apiBase()}/api/boards?client=${encodeURIComponent(token)}`,
    {
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    }
  );
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

const action = async <T>(
  kitId: string,
  body: Record<string, unknown>,
  fallback: string
): Promise<T> => {
  if (clientToken) {
    return await clientCall<T>(clientToken, body, fallback);
  }
  const res = await fetch(`${apiBase()}/api/brand-kits/${kitId}`, {
    body: JSON.stringify(body),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

/** The address the client opens: their own Social posts page. */
export const clientLink = (slug: string, token: string): string =>
  `${window.location.origin}${clientSocialPath(slug, token)}`;

export const kitSocialApi = {
  /** The pins' boards on a connected Pinterest account. */
  boards: async (kitId: string, accountId: string): Promise<PinBoard[]> =>
    (
      await action<{ boards: PinBoard[] }>(
        kitId,
        { accountId, action: "socialBoards" },
        "Couldn't read the Pinterest boards"
      )
    ).boards,

  cancel: async (kitId: string, id: string): Promise<SocialPost> =>
    (
      await action<{ post: SocialPost }>(
        kitId,
        { action: "socialCancel", id },
        "Couldn't cancel it"
      )
    ).post,

  /** The network's sign-in page, coming back to this kit's page. */
  connect: async (kitId: string, network: string): Promise<string> =>
    (
      await action<{ authUrl: string }>(
        kitId,
        { action: "socialConnect", network },
        "Couldn't start connecting"
      )
    ).authUrl,

  disconnect: (kitId: string, accountId: string): Promise<{ ok: true }> =>
    action(
      kitId,
      { accountId, action: "socialDisconnect" },
      "Couldn't disconnect it"
    ),

  get: (kitId: string): Promise<KitSocial> =>
    action(kitId, { action: "social" }, "Couldn't read the accounts"),

  /** A picture set by hand on its network, marked done. */
  handDone: async (
    kitId: string,
    done: { boardId: string; frameId: string; kind: string }
  ): Promise<SocialPost> =>
    (
      await action<{ post: SocialPost }>(
        kitId,
        { action: "socialHandDone", ...done },
        "Couldn't mark it done"
      )
    ).post,

  newLink: async (kitId: string): Promise<string> =>
    (
      await action<{ token: string }>(
        kitId,
        { action: "socialNewLink" },
        "Couldn't make a new link"
      )
    ).token,

  /** A Google Business photo: the cover, the profile picture or the logo. */
  photo: async (
    kitId: string,
    photo: Record<string, unknown>
  ): Promise<SocialPost> =>
    (
      await action<{ post: SocialPost }>(
        kitId,
        { action: "socialPhoto", ...photo },
        "Couldn't send the photo"
      )
    ).post,

  post: async (
    kitId: string,
    post: Record<string, unknown>
  ): Promise<SocialPost> =>
    (
      await action<{ post: SocialPost }>(
        kitId,
        { action: "socialPost", ...post },
        "Couldn't post"
      )
    ).post,

  posts: async (kitId: string): Promise<SocialPost[]> =>
    (
      await action<{ posts: SocialPost[] }>(
        kitId,
        { action: "socialPosts" },
        "Couldn't load the posts"
      )
    ).posts,

  /** A scheduled post moved to `at` (ISO), in place at Zernio. */
  reschedule: async (
    kitId: string,
    id: string,
    at: string
  ): Promise<SocialPost> =>
    (
      await action<{ post: SocialPost }>(
        kitId,
        { action: "socialReschedule", id, scheduledFor: at },
        "Couldn't move it"
      )
    ).post,
};

type PostRef = Pick<GuidePost, "boardId" | "frameId" | "platform">;

/** The client's Social posts page: the kit, its posts' boards, and saves. */
export const clientSocialApi = {
  board: (token: string, boardId: string): Promise<Board> =>
    clientCall(token, { action: "board", boardId }, "Couldn't load the post"),

  kit: (token: string): Promise<BrandKit & { slug: string }> =>
    clientCall(token, { action: "kit" }, "This link isn't available"),

  savePost: (
    token: string,
    post: PostRef,
    next: Pick<GuidePost, "caption" | "platform"> & {
      plannedFor?: string | null;
      sound?: string | null;
    }
  ): Promise<BrandKit & { slug: string }> =>
    clientCall(
      token,
      { action: "savePost", next, post },
      "Couldn't save the post"
    ),

  saveWords: (
    token: string,
    post: PostRef,
    edits: ReadonlyMap<string, string>
  ): Promise<Board> =>
    clientCall(
      token,
      { action: "saveWords", edits: Object.fromEntries(edits), post },
      "Couldn't save the words"
    ),
};

/** A post's board: through the client's link on their page, else as usual. */
export const readPostBoard = (boardId: string): Promise<Board> => {
  if (clientToken) {
    return clientSocialApi.board(clientToken, boardId);
  }
  return publicGuide
    ? publicGuideBoard(publicGuide, boardId)
    : boardsApi.get(boardId);
};
