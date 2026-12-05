import type { AssetComment } from "../../config/assetComment";
import type {
  CollectionClient,
  PortalCollection,
  PortalDecision,
} from "../../config/clientPortal";
import type { CommentsApi } from "../components/admin/AssetComments";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";
import type { ShareEmail } from "./sharingService";

/**
 * The client portal (api/_lib/clientPortal.ts): the admin's list of who a
 * collection is shared with, and a signed-in client's own view.
 */

const route = (): string => `${apiBase()}/api/collections`;

const clientsUrl = (collectionId: string, extra = "") =>
  `${route()}/${encodeURIComponent(collectionId)}?part=clients${extra}`;

const read = async <T>(res: Response, fallback: string): Promise<T> => {
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

const post = async (
  body: Record<string, unknown>,
  fallback: string
): Promise<Response> => {
  const res = await fetch(route(), {
    body: JSON.stringify(body),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return res;
};

/** The admin's side: who a collection is shared with. */
export const collectionClientsApi = {
  add: async (
    collectionId: string,
    email: string,
    canUpload: boolean
  ): Promise<{ clients: CollectionClient[]; emailed?: ShareEmail }> =>
    await read(
      await fetch(clientsUrl(collectionId), {
        body: JSON.stringify({ canUpload, email }),
        headers: jsonHeaders(),
        method: "POST",
      }),
      "Could not share it"
    ),
  list: async (collectionId: string): Promise<CollectionClient[]> =>
    (
      await read<{ clients: CollectionClient[] }>(
        await fetch(clientsUrl(collectionId), { headers: jsonHeaders() }),
        "Could not load who it is shared with"
      )
    ).clients,
  remove: async (
    collectionId: string,
    userId: string
  ): Promise<CollectionClient[]> =>
    (
      await read<{ clients: CollectionClient[] }>(
        await fetch(
          clientsUrl(collectionId, `&userId=${encodeURIComponent(userId)}`),
          { headers: jsonHeaders(), method: "DELETE" }
        ),
        "Could not take it back"
      )
    ).clients,
};

/** The client's side: what is shared with them, and what they do with it. */
export const clientPortalApi = {
  /** A file the client uploaded, added to one of their collections. */
  add: async (input: {
    collectionId: string;
    height?: number;
    kind: "image" | "video";
    title?: string;
    url: string;
    width?: number;
  }): Promise<PortalCollection[]> =>
    (
      (await (
        await post({ action: "portal.add", ...input }, "Could not add the file")
      ).json()) as { collections: PortalCollection[] }
    ).collections,
  collections: async (): Promise<PortalCollection[]> =>
    await read(
      await fetch(`${route()}?portal=1`, { headers: jsonHeaders() }),
      "Could not load what is shared with you"
    ),
  decide: async (
    url: string,
    decision: PortalDecision,
    note?: string
  ): Promise<{ comment?: AssetComment; status: string }> =>
    (await (
      await post(
        { action: "portal.decide", decision, note, url },
        "Could not save your answer"
      )
    ).json()) as { comment?: AssetComment; status: string },
};

/** The comment calls AssetComments makes, as a client may make them. */
export const portalCommentsApi: CommentsApi = {
  addComment: async (comment) =>
    (await (
      await post(
        { action: "portal.comment", ...comment },
        "Could not save the comment"
      )
    ).json()) as AssetComment,
  comments: async (url) =>
    await read(
      await fetch(`${route()}?portal=comments&url=${encodeURIComponent(url)}`, {
        headers: jsonHeaders(),
      }),
      "Could not load the comments"
    ),
  resolveComment: async (id, resolved) => {
    await post(
      { action: "portal.resolve", id, resolved },
      "Could not update the comment"
    );
  },
};
