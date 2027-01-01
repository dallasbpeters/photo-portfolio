import { useState } from "react";
import { useCollectionImages } from "../../../hooks/useCollectionImages";
import { useCollections } from "../../../hooks/useCollections";
import { useShelf } from "../imageShelf";
import { useKitShelf } from "../kitShelf";

/**
 * The pictures a cover can go by, from one place at a time: a library
 * collection, the brand kit, or what was made here. Shared by the picker and
 * the list an @ opens, which start where the other was left.
 */

export interface Picture {
  title: string | null;
  url: string;
}

const MADE = "made";
const BRAND = "brand";
const KEY = "covers:pictures-from";

const lastFrom = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

const isHttps = ({ url }: Picture): boolean => url.startsWith("https://");
const untitled = (url: string): Picture => ({ title: null, url });

export const usePictures = () => {
  const { collections } = useCollections();
  const [picked, setPicked] = useState<string | null>(lastFrom);
  const known =
    picked === MADE ||
    picked === BRAND ||
    collections.some((c) => c.id === picked);
  const from = (known ? picked : null) ?? collections[0]?.id ?? MADE;
  const kit = useKitShelf(from === BRAND);
  const made = useShelf().urls;
  const { images, isLoading } = useCollectionImages(
    from === MADE || from === BRAND ? null : from
  );
  const shelves: Record<string, Picture[]> = {
    [BRAND]: kit.urls.map(untitled),
    [MADE]: made.map(untitled),
  };
  const sources = [
    ...collections.map((c) => ({ count: c.itemCount, id: c.id, name: c.name })),
    ...(kit.has
      ? [{ count: undefined, id: BRAND, name: "The brand kit's pictures" }]
      : []),
    { count: undefined, id: MADE, name: "Made here" },
  ];
  return {
    from,
    isLoading,
    name: sources.find((s) => s.id === from)?.name ?? "Picture",
    /** Only those with an address the model can fetch. */
    pictures: (
      shelves[from] ?? images.map(({ title, url }) => ({ title, url }))
    ).filter(isHttps),
    setFrom: (id: string) => {
      setPicked(id);
      try {
        localStorage.setItem(KEY, id);
      } catch {
        // It starts from the first collection next time.
      }
    },
    sources,
  };
};
