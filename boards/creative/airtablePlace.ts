import type { BrandKitDoc } from "../../config/brandKit";
import type { BoardItem } from "../../types";
import type { AirtablePlace } from "./AirtablePanel";
import { newImage, newText } from "./creativeModel";

/** A picture's width over its height; 1 when it can't be read. */
export const aspectOf = (url: string): Promise<number> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth / img.naturalHeight || 1);
    img.onerror = () => resolve(1);
    img.src = url;
  });

/**
 * A cell from the brand's Airtable table, linked (AirtablePanel.tsx): it
 * fills the selected layer of its kind, or comes in as a new one.
 */
export const placeAirtableCell = (
  place: AirtablePlace,
  {
    add,
    frame,
    items,
    kitDoc,
    patch,
    selected,
  }: {
    add: (item: BoardItem) => void;
    frame: BoardItem;
    items: BoardItem[];
    kitDoc: BrandKitDoc | null;
    patch: (id: string, next: Partial<BoardItem>) => void;
    selected: BoardItem | null;
  }
): void => {
  const linked = (config: BoardItem["config"]) => ({
    ...(config ?? {}),
    airtable: place.link,
  });
  if (place.kind === "text") {
    if (selected?.kind === "text") {
      patch(selected.id, { body: place.text, config: linked(selected.config) });
      return;
    }
    add({
      ...newText(frame, items, "body", kitDoc),
      body: place.text,
      config: linked(null),
    });
    return;
  }
  if (selected?.kind === "reference") {
    patch(selected.id, {
      config: linked(selected.config),
      imageUrl: place.url,
      thumbUrl: place.url,
    });
    return;
  }
  void aspectOf(place.url).then((aspect) =>
    add({ ...newImage(frame, items, place.url, aspect), config: linked(null) })
  );
};
