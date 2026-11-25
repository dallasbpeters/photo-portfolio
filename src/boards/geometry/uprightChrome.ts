import type { CSSProperties } from "react";
import { PANEL_GAP } from "./panelPlacement";

/**
 * Where a bar over a selected item sits, kept upright when the item is turned.
 *
 * The bars are drawn inside the item, so a turned item turned them too: the
 * buttons ran down the board at the item's angle and could not be used.
 * Turned back by the item's angle, a bar is placed at the left of the turned
 * item's outer box, above it or below it, as it would be over an item that
 * had never been turned. Unturned, it is placed as it always was.
 */
export const uprightChrome = (
  item: { height: number; rotation?: number; width: number },
  /** The counter-scale that keeps the bar one size at every zoom. */
  scale: string,
  above: boolean
): CSSProperties => {
  const gap = above ? -PANEL_GAP : PANEL_GAP;
  const turn = item.rotation ?? 0;
  if (!turn) {
    return { transform: `${scale} translateY(${gap}px)` };
  }
  const rad = (turn * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const { height: h, width: w } = item;
  // The turned item's outer box, from its centre.
  const halfW = (Math.abs(w * cos) + Math.abs(h * sin)) / 2;
  const halfH = (Math.abs(w * sin) + Math.abs(h * cos)) / 2;
  // Its top-left (above) or bottom-left (below) corner, on the screen's axes…
  const x = -halfW;
  const y = above ? -halfH : halfH;
  // …in the item's own turned frame, from its top-left corner.
  const left = x * cos + y * sin + w / 2;
  const top = -x * sin + y * cos + h / 2;
  return {
    bottom: "auto",
    left,
    right: "auto",
    top,
    transform: `rotate(${-turn}deg) ${scale}${above ? " translateY(-100%)" : ""} translateY(${gap}px)`,
    transformOrigin: "0 0",
  };
};
