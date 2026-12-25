import { useMemo } from "react";
import type { ChecklistBoard } from "../../../boards/brand/BrandChecklist";
import type { BoardItem } from "../../../types";
import type { SelectedItem } from "./useSelectedItem";

const nameOf = (item: BoardItem): string =>
  item.body?.trim() || "Untitled frame";

/**
 * The board as the Brand panel's checklist sees it: its frames and the one
 * selected. A checklist line links to a frame, so
 * the frame list is all it needs; it is rebuilt only when the items change.
 */
export const useChecklistBoard = (
  boardId: string,
  items: BoardItem[],
  selection: SelectedItem
): ChecklistBoard => {
  const frames = useMemo(
    () =>
      items
        .filter((item) => item.kind === "frame")
        .map((item) => ({ id: item.id, label: nameOf(item) })),
    [items]
  );
  const picked = selection.item;
  return useMemo(
    () => ({
      frames,
      id: boardId,
      selectedFrame:
        picked?.kind === "frame"
          ? { id: picked.id, label: nameOf(picked) }
          : null,
    }),
    [boardId, frames, picked]
  );
};
