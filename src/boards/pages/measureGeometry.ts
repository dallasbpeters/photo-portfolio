import type { PageBox } from "../../../config/pageDesign.js";

/** One measured gap, in page pixels: a line from (x1, y1) to (x2, y2). */
export interface Measure {
  length: number;
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

/** The distances along one axis between spans [a0, a1] and [b0, b1]: the
 * gap between them when apart, or the two edge offsets when one overlaps
 * the other. */
const gaps = (a0: number, a1: number, b0: number, b1: number) => {
  if (b0 >= a1) {
    return b0 - a1 >= 0.5 ? [[a1, b0]] : [];
  }
  if (b1 <= a0) {
    return a0 - b1 >= 0.5 ? [[b1, a0]] : [];
  }
  return [
    [Math.min(a0, b0), Math.max(a0, b0)],
    [Math.min(a1, b1), Math.max(a1, b1)],
  ].filter(([from, to]) => to - from >= 0.5);
};

/** Where a line between two boxes runs across the other axis: mid-way
 * along their shared stretch, else through the middle of `a`. */
const crossAxisMidpoint = (a0: number, a1: number, b0: number, b1: number) => {
  const from = Math.max(a0, b0);
  const to = Math.min(a1, b1);
  return to > from ? (from + to) / 2 : (a0 + a1) / 2;
};

/**
 * Figma's and Framer's ⌥ measurements between the selected box `a` and
 * the hovered box `b` (or the page): the gap when they are apart, the
 * inset on each side when one holds the other.
 */
export const measure = (a: PageBox, b: PageBox): Measure[] => {
  const y = crossAxisMidpoint(a.y, a.y + a.height, b.y, b.y + b.height);
  const x = crossAxisMidpoint(a.x, a.x + a.width, b.x, b.x + b.width);
  return [
    ...gaps(a.x, a.x + a.width, b.x, b.x + b.width).map(([x1, x2]) => ({
      length: Math.round(x2 - x1),
      x1,
      x2,
      y1: y,
      y2: y,
    })),
    ...gaps(a.y, a.y + a.height, b.y, b.y + b.height).map(([y1, y2]) => ({
      length: Math.round(y2 - y1),
      x1: x,
      x2: x,
      y1,
      y2,
    })),
  ];
};

/** One screen pixel inside the scaled sheet. */
export const HAIRLINE = "calc(1px / var(--sheet-scale, 1))";
