import type { SanitySource } from "../../config/sanityCms.js";
import type { SitePageDoc } from "../../config/sanityPage.js";
import type { SanityMutation } from "../../config/sanityPatch.js";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/**
 * A site page's Sanity document (api/_lib/sanityPages.ts), for the builder's
 * two-way sync (useSanityPageSync.ts).
 */

export type SanityPageLoad =
  | { configured: false }
  | {
      configured: true;
      doc: SitePageDoc | null;
      source: Pick<SanitySource, "dataset" | "projectId">;
    };

const url = (boardId: string, query = "") =>
  `${apiBase()}/api/boards/${encodeURIComponent(boardId)}?part=sanity${query}`;

export const sanityPageApi = {
  load: async (boardId: string, frameId: string): Promise<SanityPageLoad> => {
    const res = await fetch(
      url(boardId, `&frame=${encodeURIComponent(frameId)}`),
      { headers: jsonHeaders() }
    );
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't read Sanity"));
    }
    return (await res.json()) as SanityPageLoad;
  },
  send: async (
    boardId: string,
    frameId: string,
    mutations: SanityMutation[]
  ): Promise<void> => {
    const res = await fetch(url(boardId), {
      body: JSON.stringify({ frameId, mutations }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't update Sanity"));
    }
  },
};
