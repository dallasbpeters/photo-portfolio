import { useState } from "react";
import { useSWRConfig } from "swr";
import { useCollections } from "../../hooks/useCollections";
import { collectionsApi } from "../../services/libraryService";

/**
 * The library collection covers are saved to: the one picked, remembered in
 * this browser, or "Story covers", which is made at the first save.
 */

const KEY = "covers:collection";
const NEW_NAME = "Story covers";

/** The choice that makes "Story covers", while no collection has the name. */
const NEW_COLLECTION = "new";

const remembered = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

const remember = (id: string) => {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Private windows can refuse storage; the choice still holds for now.
  }
};

export interface CoverToSave {
  height: number;
  title: string;
  url: string;
  width: number;
}

export const useCoverCollection = () => {
  const { collections, refresh } = useCollections();
  const { mutate } = useSWRConfig();
  const [picked, setPicked] = useState(remembered);
  const named = collections.find((c) => c.name === NEW_NAME);
  const chosen = collections.find((c) => c.id === picked) ?? named;

  const pick = (id: string) => {
    setPicked(id);
    remember(id);
  };

  const options = [
    ...(named ? [] : [{ label: `${NEW_NAME} (new)`, value: NEW_COLLECTION }]),
    ...collections.map((c) => ({ label: c.name, value: c.id })),
  ];

  /** Saves a picture there, and gives back the collection's name. */
  const save = async (cover: CoverToSave): Promise<string> => {
    // Read again: the list may still have been loading when this was pressed.
    const into =
      chosen ??
      (await collectionsApi.list()).find((c) => c.name === NEW_NAME) ??
      (await collectionsApi.create(NEW_NAME));
    await collectionsApi.addItem(into.id, {
      alt: cover.title,
      height: cover.height,
      kind: "image",
      title: cover.title,
      url: cover.url,
      width: cover.width,
    });
    pick(into.id);
    await Promise.all([refresh(), mutate(["collection", into.id])]);
    return into.name;
  };

  return { id: chosen?.id ?? NEW_COLLECTION, options, pick, save };
};
