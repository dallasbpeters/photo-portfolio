import type { AssetComment } from "../../config/assetComment";
import {
  type AssetChange,
  type AssetFilters,
  type AssetVersion,
  cleanFilters,
  type LibraryAsset,
  MAX_BULK,
  type SavedView,
} from "../../config/assetLibrary";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/**
 * The asset library's client (config/assetLibrary.ts). Served by the
 * collections route, which carries it because the project is at Vercel's
 * function limit.
 */

const route = (): string => `${apiBase()}/api/collections`;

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

/** Cut into the batches the server accepts, so any size of selection works. */
const batchesOf = (urls: string[]): string[][] => {
  const batches: string[][] = [];
  for (let i = 0; i < urls.length; i += MAX_BULK) {
    batches.push(urls.slice(i, i + MAX_BULK));
  }
  return batches;
};

export const assetLibraryApi = {
  /** A new comment (pinned with x, y or at) or a reply (with parentId). */
  addComment: async (comment: {
    at?: number | null;
    body: string;
    parentId?: string;
    url: string;
    x?: number | null;
    y?: number | null;
  }): Promise<AssetComment> => {
    const res = await post(
      { action: "assets.comment", ...comment },
      "Could not save the comment"
    );
    return (await res.json()) as AssetComment;
  },

  /** An asset's comment threads, oldest first. */
  comments: async (url: string): Promise<AssetComment[]> => {
    const res = await fetch(
      `${route()}?assets=comments&url=${encodeURIComponent(url)}`,
      { headers: jsonHeaders() }
    );
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not load the comments"));
    }
    return (await res.json()) as AssetComment[];
  },

  deleteComment: async (id: string): Promise<void> => {
    await post(
      { action: "assets.deleteComment", id },
      "Could not delete the comment"
    );
  },
  deleteView: async (id: string): Promise<void> => {
    await post(
      { action: "assets.deleteView", id },
      "Could not delete the view"
    );
  },

  /**
   * Every asset, each with its open comment threads. `ready` is false until
   * the database has the library patch.
   */
  list: async (): Promise<{ assets: LibraryAsset[]; ready: boolean }> => {
    const [res, counts] = await Promise.all([
      fetch(`${route()}?assets=1`, { headers: jsonHeaders() }),
      // A database without the comments patch yet still lists its assets.
      fetch(`${route()}?assets=openComments`, { headers: jsonHeaders() })
        .then(
          (r): Promise<Record<string, number>> =>
            r.ok ? r.json() : Promise.resolve({})
        )
        .catch((): Record<string, number> => ({})),
    ]);
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not load the library"));
    }
    const list = (await res.json()) as {
      assets: LibraryAsset[];
      ready: boolean;
    };
    return {
      ...list,
      assets: list.assets.map((asset) =>
        counts[asset.url]
          ? { ...asset, openComments: counts[asset.url] }
          : asset
      ),
    };
  },

  /** Out of the portfolio and every collection. Boards keep their pictures. */
  remove: async (urls: string[]): Promise<number> => {
    let deleted = 0;
    for (const batch of batchesOf(urls)) {
      // biome-ignore lint/performance/noAwaitInLoops: one at a time, so a failure stops the rest
      const res = await post(
        { action: "assets.delete", urls: batch },
        "Could not delete"
      );
      deleted += ((await res.json()) as { deleted: number }).deleted;
    }
    return deleted;
  },

  resolveComment: async (id: string, resolved: boolean): Promise<void> => {
    await post(
      { action: "assets.resolveComment", id, resolved },
      "Could not update the comment"
    );
  },

  saveView: async (name: string, filters: AssetFilters): Promise<SavedView> => {
    const res = await post(
      { action: "assets.saveView", filters, name },
      "Could not save the view"
    );
    return (await res.json()) as SavedView;
  },

  /** Makes another file the current version: a new upload or an older one. */
  setVersion: async (version: {
    height?: number | null;
    newUrl: string;
    note?: string;
    url: string;
    width?: number | null;
  }): Promise<{ url: string }> => {
    const res = await post(
      { action: "assets.version", ...version },
      "Could not save the version"
    );
    return (await res.json()) as { url: string };
  },

  /** Sent in batches the server accepts, so any size of selection saves. */
  update: async (urls: string[], change: AssetChange): Promise<number> => {
    const counts = await Promise.all(
      batchesOf(urls).map(async (batch) => {
        const res = await post(
          { action: "assets.update", change, urls: batch },
          "Could not save the change"
        );
        return ((await res.json()) as { updated: number }).updated;
      })
    );
    return counts.reduce((sum, n) => sum + n, 0);
  },

  versions: async (url: string): Promise<AssetVersion[]> => {
    const res = await fetch(
      `${route()}?assets=versions&url=${encodeURIComponent(url)}`,
      { headers: jsonHeaders() }
    );
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not load the versions"));
    }
    return (await res.json()) as AssetVersion[];
  },

  views: async (): Promise<SavedView[]> => {
    const res = await fetch(`${route()}?assets=views`, {
      headers: jsonHeaders(),
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not load saved views"));
    }
    const views = (await res.json()) as SavedView[];
    return views.map((view) => ({
      ...view,
      filters: cleanFilters(view.filters),
    }));
  },
};
