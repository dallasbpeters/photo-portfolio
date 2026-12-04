import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/** The board's live site address (api/_lib/liveSite.ts), minted if needed. */
export const liveSiteApi = {
  address: async (boardId: string): Promise<string> => {
    const res = await fetch(
      `${apiBase()}/api/boards/${encodeURIComponent(boardId)}?part=site`,
      { headers: jsonHeaders(), method: "POST" }
    );
    if (!res.ok) {
      throw new Error(
        await readPageError(res, "Couldn't give the site an address")
      );
    }
    return ((await res.json()) as { site: string }).site;
  },
};
