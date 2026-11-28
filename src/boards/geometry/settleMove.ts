import { settleMembership } from "../../../config/frameMembership.js";
import type { BoardItem } from "../../types";

interface MoveOrigin {
  index: number;
  originX: number;
  originY: number;
}

/**
 * The board after a drag, with each moved item's frame stored: it stays in
 * the frame it was in, wherever it was dropped, and an item that was in no
 * frame joins the one it landed in (config/frameMembership.ts). The same
 * list when there is nothing to store.
 */
export const settleMove = (
  items: BoardItem[],
  move: MoveOrigin & { carried: MoveOrigin[] }
): BoardItem[] => {
  const origins = new Map(
    [move, ...move.carried].map((m) => [
      m.index,
      { x: m.originX, y: m.originY },
    ])
  );
  // A click that moved nothing stores nothing.
  const still = items[move.index];
  if (still?.x === move.originX && still.y === move.originY) {
    return items;
  }
  // The board as it was when the drag began.
  const before = items.map((item, i) => {
    const at = origins.get(i);
    return at ? { ...item, x: at.x, y: at.y } : item;
  });
  const moved = [...origins.keys()].flatMap((i) => items[i]?.id ?? []);
  return settleMembership(items, before, moved);
};
