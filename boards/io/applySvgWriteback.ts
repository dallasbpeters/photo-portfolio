import type { BoardItem, BoardItemResult } from "../../types";
import { withNewResult } from "../run/runStore";
import type { AffinityWriteback } from "./affinity";

/**
 * An edited SVG, as the server stored it (api/boards/[id]/svg.ts), put on
 * the item. The endpoint owns `result`, the editor owns `config`: a node
 * with versions gets the edit as its newest one, selected; an item without
 * a result (a placed picture) shows the edited file in place of its own.
 */
export const applySvgWriteback = (
  boardId: string | null,
  item: BoardItem,
  writeback: AffinityWriteback
): BoardItem => {
  if (writeback.result) {
    return withNewResult(boardId, item, writeback.result as BoardItemResult);
  }
  if (writeback.imageUrl) {
    return {
      ...item,
      imageUrl: writeback.imageUrl,
      thumbUrl: writeback.imageUrl,
    };
  }
  return item;
};
