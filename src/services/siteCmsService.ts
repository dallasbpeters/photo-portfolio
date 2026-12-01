import type { CmsContent } from "../../config/cmsBinding.js";
import type { CmsCollection, CmsItem } from "../../config/cmsModel.js";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/**
 * A board's CMS (api/_lib/siteCms.ts): the collections and items its site
 * pages read. A new collection or item is sent without an id.
 */

const cmsUrl = (boardId: string) =>
  `${apiBase()}/api/boards/${encodeURIComponent(boardId)}?part=cms`;

const post = async <T>(
  boardId: string,
  body: Record<string, unknown>,
  failed: string
): Promise<T> => {
  const res = await fetch(cmsUrl(boardId), {
    body: JSON.stringify(body),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, failed));
  }
  return (res.status === 204 ? null : await res.json()) as T;
};

export type NewCollection = Omit<CmsCollection, "id"> & { id?: string };
export type NewItem = Omit<CmsItem, "id"> & { id?: string };

export const siteCmsApi = {
  deleteCollection: (boardId: string, id: string) =>
    post<null>(
      boardId,
      { action: "deleteCollection", id },
      "Couldn't delete the collection"
    ),
  deleteItem: (boardId: string, id: string) =>
    post<null>(
      boardId,
      { action: "deleteItem", id },
      "Couldn't delete the item"
    ),
  load: async (boardId: string): Promise<CmsContent> => {
    const res = await fetch(cmsUrl(boardId), { headers: jsonHeaders() });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't load the CMS"));
    }
    return (await res.json()) as CmsContent;
  },
  saveCollection: async (
    boardId: string,
    collection: NewCollection
  ): Promise<CmsCollection> =>
    (
      await post<{ collection: CmsCollection }>(
        boardId,
        { action: "saveCollection", collection },
        "Couldn't save the collection"
      )
    ).collection,
  saveItem: async (boardId: string, item: NewItem): Promise<CmsItem> =>
    (
      await post<{ item: CmsItem }>(
        boardId,
        { action: "saveItem", item },
        "Couldn't save the item"
      )
    ).item,
};
