import type paper from "paper";
import { useSyncExternalStore } from "react";

/**
 * How a point's two Bézier handles move with the Points tool: together (the
 * other handle mirrors the one dragged, so the curve stays smooth through
 * the point) or independently (only the one dragged moves, for a corner).
 * Alt does the opposite for one drag. The choice is kept between sessions.
 */

export type HandleMode = "together" | "independent";

const KEY = "svg-editor:handles";
const listeners = new Set<() => void>();

let mode: HandleMode = (() => {
  try {
    return localStorage.getItem(KEY) === "independent"
      ? "independent"
      : "together";
  } catch {
    return "together";
  }
})();

export const handleMode = (): HandleMode => mode;

export const setHandleMode = (next: HandleMode) => {
  mode = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // A private window can refuse storage; the choice holds for now.
  }
  for (const listener of listeners) {
    listener();
  }
};

export const useHandleMode = (): HandleMode =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => mode
  );

/**
 * Moves one handle of a point by `delta`. Together, the other handle turns
 * to mirror it; independently, it stays. `invert` (Alt) swaps the two.
 */
export const moveHandle = (
  segment: paper.Segment,
  side: "handle-in" | "handle-out",
  delta: paper.Point,
  invert: boolean
) => {
  const moved = side === "handle-in" ? "handleIn" : "handleOut";
  const other = side === "handle-in" ? "handleOut" : "handleIn";
  segment[moved] = segment[moved].add(delta);
  const together = (mode === "together") !== invert;
  if (together && !segment[other].isZero()) {
    segment[other] = segment[moved].multiply(-1);
  }
};
