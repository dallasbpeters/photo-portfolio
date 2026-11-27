import { layersOf } from "../../boards/creative/creativeModel";
import type { BoardItem } from "../../types";

/**
 * The headline in a frame's graphic: its biggest text, the topmost of
 * those when two are the same size. A social post on the brand guide uses
 * it as its words until its own caption is typed.
 */
export const headlineOf = (
  frame: BoardItem | undefined,
  items: BoardItem[]
): string => {
  if (!frame) {
    return "";
  }
  const [biggest] = layersOf(frame, items)
    .filter((l) => (l.kind === "text" || l.kind === "note") && l.body?.trim())
    .sort((a, b) => (b.fontSize ?? 0) - (a.fontSize ?? 0) || a.y - b.y);
  return biggest?.body?.trim().replace(/\s+/g, " ") ?? "";
};
