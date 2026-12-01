import { createContext, type ReactNode, useContext, useMemo } from "react";
import type { BoardItem } from "../../types";
import { layersOf, makeFilterLayer } from "./filterLayers";
import type { ItemFilter } from "./filterModel";

/**
 * What a picture's Filters button needs from the board: the filter layers
 * over a picture, and a way to add, change and remove them. Provided by the
 * board editor, which holds the items; absent on a published board, where
 * the button isn't shown.
 */

export interface FilterLayerActions {
  /** A new layer over the picture, on top of its others; its id. */
  add: (pictureId: string, filter: ItemFilter) => string | null;
  /** The picture's layers, bottom first. */
  layersOf: (pictureId: string) => BoardItem[];
  /** Changes one item (a layer, or a picture a layer is flattened into). */
  patch: (id: string, patch: Partial<BoardItem>) => void;
  /** The picture a layer is linked to. */
  picture: (id: string) => BoardItem | undefined;
  /** Takes an item off the board. */
  remove: (id: string) => void;
}

const FilterLayerContext = createContext<FilterLayerActions | null>(null);

export function FilterLayerProvider({
  children,
  items,
  onChange,
}: {
  children: ReactNode;
  items: BoardItem[];
  onChange: (items: BoardItem[]) => void;
}) {
  const actions = useMemo<FilterLayerActions>(
    () => ({
      add: (pictureId, filter) => {
        const picture = items.find((i) => i.id === pictureId);
        if (!picture) {
          return null;
        }
        const layer = makeFilterLayer(picture, filter, items);
        onChange([...items, layer]);
        return layer.id;
      },
      layersOf: (pictureId) => layersOf(pictureId, items),
      patch: (id, patch) =>
        onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i))),
      picture: (id) => items.find((i) => i.id === id),
      remove: (id) => onChange(items.filter((i) => i.id !== id)),
    }),
    [items, onChange]
  );
  return (
    <FilterLayerContext.Provider value={actions}>
      {children}
    </FilterLayerContext.Provider>
  );
}

/** The board's filter layer actions, or null where there are none. */
export const useFilterLayers = (): FilterLayerActions | null =>
  useContext(FilterLayerContext);
