import type {
  ConnectInfo,
  KitSocial,
  PinBoard,
  SocialPost,
} from "../../config/socialPost";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/**
 * A brand kit's social posting through Zernio (api/_lib/socialPosts.ts):
 * the Social posts page's actions on the kit, and the client's public link.
 */

const action = async <T>(
  kitId: string,
  body: Record<string, unknown>,
  fallback: string
): Promise<T> => {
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

/** The address the client opens to connect their accounts. */
export const connectLink = (token: string): string =>
  `${window.location.origin}/connect/${token}`;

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
};

/** The client's link: public, the token is the key. */
export const clientConnectApi = {
  /** The network's sign-in page, coming back to the link. */
  connect: async (token: string, network: string): Promise<string> => {
    const res = await fetch(
      `${apiBase()}/api/boards?connect=${encodeURIComponent(token)}&network=${encodeURIComponent(network)}`
    );
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't start connecting"));
    }
    return ((await res.json()) as { authUrl: string }).authUrl;
  },

  get: async (token: string): Promise<ConnectInfo> => {
    const res = await fetch(
      `${apiBase()}/api/boards?connect=${encodeURIComponent(token)}`
    );
    if (!res.ok) {
      throw new Error(await readPageError(res, "This link isn't available"));
    }
    return (await res.json()) as ConnectInfo;
  },
};
