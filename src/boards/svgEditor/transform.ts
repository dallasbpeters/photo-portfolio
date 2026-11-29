import paper from "paper";
import type { SvgEditorEngine } from "./engine";

/**
 * The selection moved, sized and flipped by numbers, from the panel's
 * Transform section. Every change is one undoable step, and acts on the
 * whole selection as one box, the way a drag on its handles does.
 */

export interface Box {
  height: number;
  width: number;
  x: number;
  y: number;
}

const boundsOf = (items: paper.Item[]): paper.Rectangle | null => {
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

/** The selection's box, in the drawing's own units; null with none selected. */
export const selectionBox = (engine: SvgEditorEngine): Box | null => {
  const box = boundsOf(engine.selectedTop);
  return box
    ? { height: box.height, width: box.width, x: box.x, y: box.y }
    : null;
};

/** Mirrors the selection across its own centre, side to side or top to bottom. */
export const flipSelection = (
  engine: SvgEditorEngine,
  axis: "horizontal" | "vertical"
) => {
  const items = engine.selectedTop;
  const box = boundsOf(items);
  if (!box) {
    return;
  }
  engine.checkpoint();
  const [sx, sy] = axis === "horizontal" ? [-1, 1] : [1, -1];
  for (const item of items) {
    item.scale(sx, sy, box.center);
  }
  engine.notify();
};

/** The size `next` asks for; with `keep`, one changed side sets the other. */
const nextSize = (
  box: paper.Rectangle,
  next: Partial<Box>,
  keep: boolean
): { height: number; width: number } => {
  const width = next.width ?? box.width;
  const height = next.height ?? box.height;
  if (!keep || box.width <= 0 || box.height <= 0) {
    return { height, width };
  }
  if (next.width !== undefined && next.height === undefined) {
    return { height: (box.height * width) / box.width, width };
  }
  if (next.height !== undefined && next.width === undefined) {
    return { height, width: (box.width * height) / box.height };
  }
  return { height, width };
};

/**
 * Moves and sizes the selection to `next`, from its top left corner. With
 * `keep`, a changed width sets the height in proportion, and the other way.
 * A size of zero is refused: a shape scaled to nothing can't be scaled back.
 */
export const setSelectionBox = (
  engine: SvgEditorEngine,
  next: Partial<Box>,
  keep = false
) => {
  const items = engine.selectedTop;
  const box = boundsOf(items);
  if (!box) {
    return;
  }
  const { width, height } = nextSize(box, next, keep);
  if (!(width > 0 && height > 0)) {
    return;
  }
  engine.checkpoint();
  const sx = box.width > 0 ? width / box.width : 1;
  const sy = box.height > 0 ? height / box.height : 1;
  const to = new paper.Point(next.x ?? box.x, next.y ?? box.y);
  for (const item of items) {
    if (sx !== 1 || sy !== 1) {
      item.scale(sx, sy, box.topLeft);
    }
    item.translate(to.subtract(box.topLeft));
  }
  engine.notify();
};
