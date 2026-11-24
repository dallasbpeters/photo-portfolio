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
const HANDLE = 5;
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
