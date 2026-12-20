import useSWR from "swr";
import { fetchGuidePart, guideReader } from "../services/guideReader";
import { collectionsApi } from "../services/libraryService";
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
      // A guide's reader gets the guide's own collection through the guide,
      // as a collection is admin-only otherwise.
      const reader = guideReader();
      if (!reader) {
        return await collectionsApi.get(collectionId as string);
      }
      const res = await fetchGuidePart(reader, "collection=1");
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
