import paper from "paper";
import { useSyncExternalStore } from "react";
import type { SvgEditorEngine } from "./engine";
import { HANDLE } from "./rotate";

/**
 * Scaling the selection by a corner of its box. The box is the selection's
 * whole box (every selected item together), the same box the corner was
 * grabbed on and the one the scale is measured against: measuring one
 * item's box against the whole selection's is what snapped a selection to
 * a sliver. Proportions are kept unless the setting is off; Shift flips it
 * for one drag.
 */

const MIN_SCALE_SIZE = 1e-3;
const KEEP_KEY = "svg-editor:keep-proportions";

const OPPOSITE = {
  bottomLeft: "topRight",
  bottomRight: "topLeft",
  topLeft: "bottomRight",
  topRight: "bottomLeft",
} as const;
type Corner = keyof typeof OPPOSITE;

/* ------------------------------------------------- keep proportions */

const listeners = new Set<() => void>();
let keep = (() => {
  try {
    return localStorage.getItem(KEEP_KEY) !== "0";
  } catch {
    return true;
  }
})();

export const setKeepProportions = (on: boolean) => {
  keep = on;
  try {
    localStorage.setItem(KEEP_KEY, on ? "1" : "0");
  } catch {
    // A private window can refuse storage; the choice holds for now.
  }
  for (const listener of listeners) {
    listener();
  }
};

export const useKeepProportions = (): boolean =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => keep
  );

/* ------------------------------------------------------------ scale */

/** The box round everything selected, or null with nothing selected. */
export const selectionBox = (
  engine: SvgEditorEngine
): paper.Rectangle | null => {
  const [first, ...rest] = engine.selectedTop;
  if (!first) {
    return null;
  }
  let box = first.bounds.clone();
  for (const item of rest) {
    box = box.unite(item.bounds);
  }
  return box;
};

/** The selection box's corner under a press, and the one opposite it. */
export const grabCorner = (
  engine: SvgEditorEngine,
  point: paper.Point
): { box: paper.Rectangle; from: paper.Point } | null => {
  const box = selectionBox(engine);
  if (!box) {
    return null;
  }
  // The same reach as the rotate ring starts beyond (rotate.ts).
  const reach = HANDLE / engine.scope.view.zoom;
  for (const corner of Object.keys(OPPOSITE) as Corner[]) {
    if ((box[corner] as paper.Point).getDistance(point) <= reach) {
      return { box, from: box[OPPOSITE[corner]] as paper.Point };
    }
  }
  return null;
};

/** The box from the fixed corner to the pointer, in proportion or not. */
const scaleTarget = (
  event: paper.ToolEvent,
  from: paper.Point,
  start: paper.Rectangle
): paper.Rectangle => {
  const d = event.point.subtract(from);
  const inProportion = keep !== Boolean(event.modifiers.shift);
  if (!inProportion || start.width === 0 || start.height === 0) {
    return new paper.Rectangle(from, event.point);
  }
  const factor = Math.max(
    Math.abs(d.x) / start.width,
    Math.abs(d.y) / start.height
  );
  const corner = from.add(
    new paper.Point(
      (Math.sign(d.x) || 1) * start.width * factor,
      (Math.sign(d.y) || 1) * start.height * factor
    )
  );
  return new paper.Rectangle(from, corner);
};

/** Scales the selection so its whole box fills the dragged one. */
export const scaleSelection = (
  engine: SvgEditorEngine,
  event: paper.ToolEvent,
  from: paper.Point,
  start: paper.Rectangle
) => {
  const current = selectionBox(engine);
  if (!current) {
    return;
  }
  const target = scaleTarget(event, from, start);
  if (
    current.width < MIN_SCALE_SIZE ||
    current.height < MIN_SCALE_SIZE ||
    target.width < MIN_SCALE_SIZE ||
    target.height < MIN_SCALE_SIZE
  ) {
    return;
  }
  const sx = target.width / current.width;
  const sy = target.height / current.height;
  for (const item of engine.selectedTop) {
    item.scale(sx, sy, from);
  }
};
