import useSWR from "swr";
import type { GuideSlot } from "../../../config/guideSlots.js";
import { boardsApi } from "../../services/portfolioService";
import type { BoardItem } from "../../types";

/** What fills one guide slot, in words for the slot list. */
export interface SlotFill {
  /** The board's name, or null when it is this board. */
  board: string | null;
  /** True when the item is gone from its board. */
  missing: boolean;
  name: string;
}

const nameOf = (item: BoardItem): string =>
  item.body?.trim() || (item.kind === "frame" ? "Untitled frame" : "Picture");

/**
 * Names what is in each filled slot, and the board it is on, so the slot
 * list can say what is where. It loads the boards only while `open` is
 * true, so a closed list costs nothing.
 */
export function useSlotFill(
  slots: GuideSlot[],
  boardId: string,
  open: boolean
): Map<string, SlotFill> {
  const ids = [...new Set(slots.map((s) => s.boardId))].sort();
  const { data } = useSWR(
    open && ids.length ? ["guide-slot-fill", ...ids] : null,
    () => Promise.all(ids.map((id) => boardsApi.get(id).catch(() => null)))
  );
  const fill = new Map<string, SlotFill>();
  for (const slot of slots) {
    const board = data?.find((b) => b?.id === slot.boardId);
    const item = board?.items?.find((i) => i.id === slot.itemId);
    const here = slot.boardId === boardId;
    fill.set(slot.slot, {
      board: here ? null : (board?.title ?? "another board"),
      missing: Boolean(board) && !item,
      name: item ? nameOf(item) : "…",
    });
  }
  return fill;
}
