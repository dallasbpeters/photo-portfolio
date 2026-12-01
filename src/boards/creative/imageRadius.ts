import type { BoardItem } from "../../types";

/**
 * A picture's corner radius in canvas units, set in the frame editor and by
 * bento layouts. Zero for square corners, which is every picture placed
 * before corners could be rounded.
 */
export const imageRadius = (item: BoardItem): number => {
  const radius = (item.config as { radius?: unknown } | null)?.radius;
  return typeof radius === "number" && Number.isFinite(radius) && radius > 0
    ? radius
    : 0;
};

/** A browser window's corners on the board (--radius-window, 0.625rem). */
export const WINDOW_RADIUS = 10;

/**
 * A layer's corner radius as drawn: a picture's own, and a browser window's
 * own if set, else the window's rounding, so it keeps its corners in a frame
 * and in an export as it does on the board.
 */
export const layerRadius = (item: BoardItem): number => {
  if (item.kind === "op" && item.nodeType === "browser") {
    const radius = (item.config as { radius?: unknown } | null)?.radius;
    return typeof radius === "number" && Number.isFinite(radius) && radius >= 0
      ? radius
      : WINDOW_RADIUS;
  }
  return imageRadius(item);
};
