import type { PageBox } from "../../../config/pageDesign.js";
import {
  type Guides,
  NO_GUIDES,
  type ResizeHandle,
  type SnapOptions,
  snapMove,
  snapResize,
} from "../geometry/alignmentGuides";
import { resizeBox } from "../geometry/resizeBox";
import { buildSnapIndex, type SnapIndex } from "../geometry/snapIndex";

/**
 * The board's smart guides, pointed at a page: the page's own edges and
 * middle are targets, as are every other layer's. The stage hands the index
 * to the board's snapMove and snapResize, so a page snaps the way the board
 * does.
 */

export const HANDLES: ResizeHandle[] = [
  "nw",
  "n",
  "ne",
  "e",
  "se",
  "s",
  "sw",
  "w",
];

/** The page's pseudo layer, a backdrop like a board frame. */
const PAGE_TARGET = "__page__";

export const pageSnapIndex = (
  others: (PageBox & { id: string })[],
  page: { height: number; width: number }
): SnapIndex =>
  buildSnapIndex(
    [
      {
        height: page.height,
        id: PAGE_TARGET,
        kind: "frame",
        width: page.width,
        x: 0,
        y: 0,
      },
      ...others.map((box) => ({ ...box, kind: "text" as const })),
    ],
    { includeCanvas: false }
  );

interface Bounds {
  height: number;
  width: number;
}

/** A moved box kept whole and on the page. A full-height section only needs
 * its top on the page, since it grows with its content. */
export const keepOnPage = (
  box: PageBox,
  page: Bounds,
  fullHeight = false
): PageBox => ({
  ...box,
  x: Math.max(0, Math.min(page.width - box.width, Math.round(box.x))),
  y: Math.max(
    0,
    Math.min(page.height - (fullHeight ? 1 : box.height), Math.round(box.y))
  ),
});

/** A resized box with any edge past the page pulled back to it. */
export const clipToPage = (box: PageBox, page: Bounds): PageBox => {
  const left = Math.max(0, Math.round(box.x));
  const top = Math.max(0, Math.round(box.y));
  const right = Math.min(page.width, Math.round(box.x + box.width));
  const bottom = Math.min(page.height, Math.round(box.y + box.height));
  return { ...box, height: bottom - top, width: right - left, x: left, y: top };
};

const MIN_SIZE = 24;

/** One frame of a drag on the page, in page pixels from where it began. */
export interface Gesture {
  /** ⌥ resizes about the box's middle, both sides at once. */
  alt?: boolean;
  before: PageBox;
  dx: number;
  dy: number;
  /** A full-height section grows with its content: only x and width move. */
  fullHeight: boolean;
  options: SnapOptions;
  page: Bounds;
  /** Shift keeps a move on one axis and a corner resize in proportion. */
  shift: boolean;
  snap: SnapIndex;
}

export interface Placed {
  box: PageBox;
  guides: Guides;
}

export const dragMove = (g: Gesture): Placed => {
  const across = Math.abs(g.dx) > Math.abs(g.dy);
  const moved = {
    ...g.before,
    x: g.before.x + (g.shift && !across ? 0 : g.dx),
    y: g.before.y + (g.shift && across ? 0 : g.dy),
  };
  const snapped = snapMove(
    g.fullHeight ? { ...moved, height: 0 } : moved,
    g.snap,
    g.options
  );
  return {
    box: keepOnPage(
      { ...moved, x: snapped.x, y: snapped.y },
      g.page,
      g.fullHeight
    ),
    guides: snapped.guides,
  };
};

/** A resize about the middle: the dragged edge moves twice as far, and the
 * box is put back on its old centre. An axis the resize left alone keeps
 * its place, and a full-height section keeps its top. */
const fromCentre = (g: Gesture, handle: ResizeHandle) => {
  const doubled = resizeBox({
    dx: g.dx * 2,
    dy: g.fullHeight ? 0 : g.dy * 2,
    handle,
    lockAspect: g.shift,
    minSize: MIN_SIZE,
    origin: g.before,
  });
  return {
    ...doubled,
    x: g.before.x + (g.before.width - doubled.width) / 2,
    y: g.fullHeight
      ? doubled.y
      : g.before.y + (g.before.height - doubled.height) / 2,
  };
};

export const dragResize = (g: Gesture, handle: ResizeHandle): Placed => {
  const dragged = g.alt
    ? fromCentre(g, handle)
    : resizeBox({
        dx: g.dx,
        dy: g.fullHeight ? 0 : g.dy,
        handle,
        lockAspect: g.shift,
        minSize: MIN_SIZE,
        origin: g.before,
      });
  const sized =
    g.shift || g.alt
      ? { ...dragged, guides: NO_GUIDES }
      : snapResize(dragged, handle, g.snap, g.options);
  const box = clipToPage(
    {
      ...g.before,
      height: sized.height,
      width: sized.width,
      x: sized.x,
      y: sized.y,
    },
    g.page
  );
  return {
    box: g.fullHeight
      ? { ...box, height: g.before.height, y: g.before.y }
      : box,
    guides: sized.guides,
  };
};
