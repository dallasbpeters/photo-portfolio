import { useEffect, useRef } from "react";
import type { LibraryAsset } from "../../../config/assetLibrary";
import { assetLibraryApi } from "../../services/assetLibraryApi";
import { collectionsApi } from "../../services/libraryService";
import type { Collection } from "../../types";

/** How often an open Library reads again while it is in view. */
const EVERY_MS = 30_000;

/**
 * The Library kept in step with the collections it is made of.
 *
 * It reads every photo and collection item when it opens; a file added to a
 * collection elsewhere (the Collections page, a board's Collect menu, a
 * client's upload, another tab) only showed after a reload. So it reads
 * again when its window comes back into view, and every 30 seconds while in
 * view. A quiet read that fails leaves the list as it was.
 */
export const useLibrarySync = (
  setAssets: (assets: LibraryAsset[]) => void,
  setCollections: (collections: Collection[]) => void
) => {
  const refresh = () => {
    assetLibraryApi
      .list()
      .then((result) => setAssets(result.assets))
      .catch(() => undefined);
    collectionsApi
      .list()
      .then(setCollections)
      .catch(() => undefined);
  };
  const latest = useRef(refresh);
  latest.current = refresh;
  useEffect(() => {
    const again = () => {
      if (!document.hidden) {
        latest.current();
      }
    };
    const timer = window.setInterval(again, EVERY_MS);
    window.addEventListener("focus", again);
    document.addEventListener("visibilitychange", again);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", again);
      document.removeEventListener("visibilitychange", again);
    };
  }, []);
};
