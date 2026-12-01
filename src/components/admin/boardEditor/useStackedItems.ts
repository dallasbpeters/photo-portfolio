import { type SetStateAction, useCallback, useState } from "react";
import { layoutStacks } from "../../../../config/stackLayout";
import { followFilterLayers } from "../../../boards/filters/filterLayers";
import type { BoardItem } from "../../../types";

/**
 * The board's items, with every auto-layout stack laid out on each change.
 *
 * At the one place the items are held, so a drag, a retyped text, a delete, an
 * undo and a load all settle stacks the same way and no gesture needs to know
 * stacks exist (config/stackLayout.ts). Filter layers are kept on their
 * pictures here too, for the same reason (filters/filterLayers.ts).
 */
export const useStackedItems = () => {
  const [items, setRaw] = useState<BoardItem[]>([]);
  const setItems = useCallback(
    (next: SetStateAction<BoardItem[]>) =>
      setRaw((current) =>
        layoutStacks(
          followFilterLayers(
            current,
            typeof next === "function" ? next(current) : next
          )
        )
      ),
    []
  );
  return [items, setItems] as const;
};
