import type paper from "paper";
import type { SvgEditorEngine } from "./engine";

/**
 * Turning the selection with the Select tool, as in any drawing app: the
 * band just outside a corner of a selected shape's box turns everything
 * selected about the selection's centre. Shift turns in 15° steps.
 */

/** How far outside a corner the pointer can be and still turn, in screen px. */
const RING = 20;
/** Closer than this is the corner's own handle, which scales. */
export const HANDLE = 5;
const SNAP_DEGREES = 15;
const CORNERS = ["topLeft", "topRight", "bottomLeft", "bottomRight"] as const;

const unionBounds = (items: paper.Item[]): paper.Rectangle | null => {
  const [first, ...rest] = items;
  if (!first) {
    return null;
  }
  let box = first.bounds;
  for (const item of rest) {
    box = box.unite(item.bounds);
  }
  return box;
};

/** True where a press would turn the selection rather than pick or scale. */
export const rotateZoneAt = (
  engine: SvgEditorEngine,
  point: paper.Point
): boolean => {
  const { zoom } = engine.scope.view;
  for (const item of engine.selectedTop) {
    const box = item.bounds;
    if (box.contains(point)) {
      continue;
    }
    for (const name of CORNERS) {
      const distance = point.getDistance(box[name]) * zoom;
      if (distance > HANDLE && distance <= RING) {
        return true;
      }
    }
  }
  return false;
};

/**
 * Starts a turn at `down`. The function it returns turns the selection to
 * where the pointer is now; call it on every drag.
 */
export const startRotation = (engine: SvgEditorEngine, down: paper.Point) => {
  const items = engine.selectedTop;
  const center = unionBounds(items)?.center ?? down;
  const startAngle = down.subtract(center).angle;
  let applied = 0;
  return (event: paper.ToolEvent) => {
    let total = event.point.subtract(center).angle - startAngle;
    if (event.modifiers.shift) {
      total = Math.round(total / SNAP_DEGREES) * SNAP_DEGREES;
    }
    const step = total - applied;
    if (step === 0) {
      return;
    }
    for (const item of items) {
      item.rotate(step, center);
    }
    applied = total;
  };
};

/** Says on the canvas whether a press here would turn the selection. */
export const showRotateCue = (engine: SvgEditorEngine, on: boolean) => {
  const canvas = engine.scope.view.element;
  if (!canvas) {
    return;
  }
  if (on) {
    canvas.dataset.rotating = "true";
  } else {
    delete canvas.dataset.rotating;
  }
};

/** The box round everything selected, or null with nothing selected. */
export const selectionBounds = (
  engine: SvgEditorEngine
): paper.Rectangle | null => unionBounds(engine.selectedTop);

/**
 * Turns the selection by `degrees` about its centre, as one undoable step:
 * the panel's buttons and angle field.
 */
export const rotateSelection = (engine: SvgEditorEngine, degrees: number) => {
  const items = engine.selectedTop;
  const box = unionBounds(items);
  if (!(box && degrees)) {
    return;
  }
  engine.checkpoint();
  for (const item of items) {
    item.rotate(degrees, box.center);
  }
  engine.notify();
};

/**
 * Starts a turn from the rotate handle (RotateHandle.tsx), in screen
 * pixels: returns the function that turns the selection to the pointer.
 */
export const startHandleTurn = (
  engine: SvgEditorEngine,
  pointer: { x: number; y: number }
) => {
  const items = engine.selectedTop;
  const box = unionBounds(items);
  if (!box) {
    return null;
  }
  engine.checkpoint();
  const { view } = engine.scope;
  const centre = view.projectToView(box.center);
  const angleTo = (p: { x: number; y: number }) =>
    (Math.atan2(p.y - centre.y, p.x - centre.x) * 180) / Math.PI;
  const startAngle = angleTo(pointer);
  let applied = 0;
  return (at: { x: number; y: number }, snap: boolean) => {
    let total = angleTo(at) - startAngle;
    if (snap) {
      total = Math.round(total / SNAP_DEGREES) * SNAP_DEGREES;
    }
    const step = total - applied;
    if (step === 0) {
      return;
    }
    for (const item of items) {
      item.rotate(step, box.center);
    }
    applied = total;
    engine.notify();
  };
};
