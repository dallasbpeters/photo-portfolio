import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/**
 * Whether the images API serves a collection without the key, for a public
 * page such as Framer. See api/_lib/publicImages.ts.
 */

const send = async (
  collectionId: string,
  body: Record<string, unknown>
): Promise<boolean> => {
  const res = await fetch(`${apiBase()}/api/collections/${collectionId}`, {
    body: JSON.stringify({ action: "images.public", ...body }),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, "Could not change it"));
  }
  const data = (await res.json()) as { public?: unknown };
  return data.public === true;
};

/** The address a public page fetches the collection's pictures from. */
export const publicImagesUrl = (collectionId: string): string =>
  `${window.location.origin}/api/collections?images=${collectionId}`;

export const publicImagesApi = {
  get: (collectionId: string) => send(collectionId, {}),
  set: (collectionId: string, on: boolean) =>
    send(collectionId, { public: on }),
};
