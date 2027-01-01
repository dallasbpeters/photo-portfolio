import { block, type Draw, type Linework } from "./linework";

/**
 * A sign drawn by even lines growing thick where they cross it, as on a
 * banknote. The sign is only a yes or no for each point, so one is a few
 * lines to add.
 */

/** Whether a point is in the sign; x and y run from -1 to 1 across it. */
type Sign = (x: number, y: number) => boolean;

const inBox = (
  x: number,
  y: number,
  [l, t, r, b]: readonly [number, number, number, number]
): boolean => x >= l && x <= r && y >= t && y <= b;

/** How far a point is from the line between two others. */
const offLine = (
  x: number,
  y: number,
  [ax, ay, bx, by]: readonly [number, number, number, number]
): number => {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(
    0,
    Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))
  );
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};

/** A page with a turned corner and lines of text. */
const page: Sign = (x, y) =>
  inBox(x, y, [-0.68, -0.95, 0.68, 0.95]) &&
  !(x > 0.24 && y < -0.51 && x - 0.24 > y + 0.95) &&
  ![-0.25, 0.1, 0.45].some((at) => inBox(x, y, [-0.42, at, 0.42, at + 0.15]));

/** A tick in a square. */
const check: Sign = (x, y) =>
  inBox(x, y, [-0.86, -0.86, 0.86, 0.86]) &&
  Math.min(
    offLine(x, y, [-0.44, 0.04, -0.12, 0.36]),
    offLine(x, y, [-0.12, 0.36, 0.46, -0.32])
  ) > 0.13;

/** A table: a head and three rows. */
const rows: Sign = (x, y) =>
  inBox(x, y, [-0.98, -0.82, 0.98, 0.82]) &&
  ![-0.38, 0.02, 0.42].some((at) => Math.abs(y - at) < 0.055) &&
  !(y > -0.38 && [-0.34, 0.32].some((at) => Math.abs(x - at) < 0.05));

/** A comment. */
const comment: Sign = (x, y) =>
  (inBox(x, y, [-0.95, -0.8, 0.95, 0.42]) ||
    (y >= 0.42 && y < 0.9 && x > -0.6 && x < -0.6 + (0.9 - y) * 1.1)) &&
  ![-0.42, -0.1].some((at) => inBox(x, y, [-0.6, at, 0.6, at + 0.14]));

/** An arrow: on to the next person. */
const onward: Sign = (x, y) =>
  inBox(x, y, [-0.95, -0.2, 0.2, 0.2]) ||
  (x >= 0.12 && x <= 0.95 && Math.abs(y) <= (0.95 - x) * 0.94);

const LINES = 46;
const STEPS = 150;
const THIN = 0.13;
const THICK = 0.56;

const woven =
  (sign: Sign, upright: boolean): Draw =>
  (w, h): Linework => {
    const size = Math.min(w, h) * 0.42;
    // Lines as far apart whatever the box's shape.
    const gap = Math.max(w, h) / LINES;
    const along = upright ? h : w;
    const across = upright ? w : h;
    const step = along / STEPS;
    const rects: string[] = [];
    for (let at = gap / 2; at < across; at += gap) {
      let from = 0;
      let inside: boolean | null = null;
      const close = (until: number) => {
        if (inside === null || until <= from) {
          return;
        }
        const wide = gap * (inside ? THICK : THIN);
        rects.push(
          upright
            ? block(at - wide / 2, from, wide, until - from)
            : block(from, at - wide / 2, until - from, wide)
        );
      };
      for (let k = 0; k < STEPS; k += 1) {
        const pos = (k + 0.5) * step;
        const [x, y] = upright ? [at, pos] : [pos, at];
        const now = sign((x - w / 2) / size, (y - h / 2) / size);
        if (now !== inside) {
          close(k * step);
          from = k * step;
          inside = now;
        }
      }
      close(along);
    }
    return { fill: rects.join("") };
  };

export const WOVEN: readonly Draw[] = [
  woven(page, true),
  woven(check, false),
  woven(comment, true),
  woven(rows, true),
  woven(onward, false),
];
