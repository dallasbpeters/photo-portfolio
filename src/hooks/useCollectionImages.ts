import useSWR from "swr";
import { collectionsApi } from "../services/libraryService";
import { apiBase } from "../services/portfolioService";
import { publicGuideSlug } from "../services/socialPostService";
import type { CollectionItem } from "../types";

/**
 * The pictures in a brand's linked library collection. Shared by the kit
 * editor, the brand guide and a board's Brand panel, under one SWR key, so
 * adding to the collection anywhere shows up everywhere after a refresh.
 */
export const useCollectionImages = (
  collectionId: string | null | undefined
): { images: CollectionItem[]; isLoading: boolean } => {
  const { data, isLoading } = useSWR(
    collectionId ? ["collection", collectionId] : null,
    async () => {
      // A reader of a public guide with no sign-in: the guide serves its own
      // collection, as a collection is admin-only otherwise.
      const slug = publicGuideSlug();
      if (!slug) {
        return await collectionsApi.get(collectionId as string);
      }
      const res = await fetch(
        `${apiBase()}/api/brand-kits?guide=${encodeURIComponent(slug)}&collection=1`
      );
      return res.ok
        ? ((await res.json()) as { items: CollectionItem[] })
        : { items: [] };
    }
  );
  return {
    images: (data?.items ?? []).filter((item) => item.kind === "image"),
    isLoading,
  };
};
