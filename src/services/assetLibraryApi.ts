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

export const assetLibraryApi = {
  deleteView: async (id: string): Promise<void> => {
    await post(
      { action: "assets.deleteView", id },
      "Could not delete the view"
    );
  },

  /** Every asset. `ready` is false until the database has the library patch. */
  list: async (): Promise<{ assets: LibraryAsset[]; ready: boolean }> => {
    const res = await fetch(`${route()}?assets=1`, { headers: jsonHeaders() });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not load the library"));
    }
    return (await res.json()) as { assets: LibraryAsset[]; ready: boolean };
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
    const batches: string[][] = [];
    for (let i = 0; i < urls.length; i += MAX_BULK) {
      batches.push(urls.slice(i, i + MAX_BULK));
    }
    const counts = await Promise.all(
      batches.map(async (batch) => {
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
