import { withinFrame } from "../../../config/graph.js";
import type { BoardItem } from "../../types";

/**
 * The title of the frame an item sits in: the innermost one, as the board
 * counts it (centre inside). A new SVG takes it as its name, so a logo
 * placed in a frame called "Logo" is saved as "Logo".
 */
export const frameTitleOf = (
  itemId: string,
  items: readonly BoardItem[]
): string | null => {
  const item = items.find((i) => i.id === itemId);
  if (!item) {
    return null;
  }
  const frames = items
    .filter(
      (frame) => frame.kind === "frame" && withinFrame(frame, [item]).length > 0
    )
    .sort((a, b) => a.width * a.height - b.width * b.height);
  return frames[0]?.body?.trim() || null;
};
