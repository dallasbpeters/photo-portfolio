import type {
  Gallery,
  GalleryLocked,
  GallerySettings,
  GalleryShare,
} from "../../config/gallery";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";
import { keepPass, passHeaders } from "./reviewPass";

/**
 * Client galleries: links made and managed by the owner on a collection,
 * opened by a client with no sign-in (the token is the key). See
 * api/_lib/galleries.ts.
 */

/** The address a client opens, on this site. */
export const galleryLink = (token: string): string =>
  `${window.location.origin}/gallery/${token}`;

/** Where this browser keeps the pass for a locked link. */
const passSlot = (token: string): string => `gallery:${token}`;

const publicUrl = (token: string): string =>
  `${apiBase()}/api/collections?gallery=${encodeURIComponent(token)}`;

const send = async <T>(
  token: string,
  body: Record<string, unknown>,
  fallback: string
): Promise<T> => {
  const res = await fetch(publicUrl(token), {
    body: JSON.stringify(body),
    headers: { ...jsonHeaders(), ...passHeaders(passSlot(token)) },
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

export const galleryApi = {
  /** The gallery, or `{ locked, title }` until the password is given. */
  get: async (token: string): Promise<Gallery | GalleryLocked> => {
    const res = await fetch(publicUrl(token), {
      headers: { ...jsonHeaders(), ...passHeaders(passSlot(token)) },
    });
    if (res.status === 401) {
      const data = (await res
        .json()
        .catch(() => ({}))) as Partial<GalleryLocked>;
      if (data.locked) {
        // A pass this browser kept for an old password no longer opens it.
        keepPass(passSlot(token), null);
        return { locked: true, title: data.title ?? "" };
      }
    }
    if (!res.ok) {
      throw new Error(await readPageError(res, "This link isn't available"));
    }
    return (await res.json()) as Gallery;
  },

  pick: (token: string, itemId: string, picked: boolean) =>
    send<{ picks: string[] }>(
      token,
      { action: "pick", itemId, picked },
      "Couldn't save that"
    ),

  submit: (
    token: string,
    client: { email: string; name: string; note: string }
  ) =>
    send<{ submittedAt: string }>(
      token,
      { action: "submit", ...client },
      "Couldn't send your favorites"
    ),

  unlock: async (token: string, password: string): Promise<void> => {
    const { pass } = await send<{ pass: string | null }>(
      token,
      { action: "unlock", password },
      "That isn't the password"
    );
    keepPass(passSlot(token), pass);
  },
};

const ownerAction = async <T>(
  collectionId: string,
  body: Record<string, unknown>,
  fallback: string
): Promise<T> => {
  const res = await fetch(`${apiBase()}/api/collections/${collectionId}`, {
    body: JSON.stringify(body),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

export const galleryLinksApi = {
  create: (collectionId: string, settings: GallerySettings) =>
    ownerAction<GalleryShare>(
      collectionId,
      { action: "share", ...settings },
      "Couldn't make the link"
    ),
  list: (collectionId: string) =>
    ownerAction<GalleryShare[]>(
      collectionId,
      { action: "shares" },
      "Couldn't load the links"
    ),
  revoke: (collectionId: string, token: string) =>
    ownerAction<GalleryShare>(
      collectionId,
      { action: "revokeShare", token },
      "Couldn't turn the link off"
    ),
  update: (collectionId: string, token: string, settings: GallerySettings) =>
    ownerAction<GalleryShare>(
      collectionId,
      { action: "updateShare", token, ...settings },
      "Couldn't save the link"
    ),
};
