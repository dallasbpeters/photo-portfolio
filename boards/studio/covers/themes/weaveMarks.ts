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

/** Two peaks, the near one with snow on it. */
const peaks: Sign = (x, y) => {
  const under = (at: number, top: number, slope: number) =>
    y >= top + Math.abs(x - at) * slope && y <= 0.78;
  const snow = Math.abs(y + 0.28 - Math.abs(x + 0.22) * 0.5) < 0.07;
  return (under(-0.22, -0.9, 2.1) && !snow) || under(0.5, -0.3, 2.1);
};

/** A boat under two sails. */
const boat: Sign = (x, y) =>
  (x > 0.05 && y > -0.95 && y < 0.3 && x < 0.05 + (y + 0.95) * 0.68) ||
  (x < -0.05 && y > -0.6 && y < 0.3 && x > -0.05 - (y + 0.6) * 0.72) ||
  (y > 0.42 && y < 0.86 && Math.abs(x) < 1.16 - y * 0.62);

/** Steps up. */
const stairs: Sign = (x, y) =>
  inBox(x, y, [-0.9, -0.9, 0.9, 0.9]) &&
  y > 0.9 - 0.45 * Math.ceil(((x + 0.9) / 1.8) * 4);

/** An arrow. */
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
  woven(peaks, true),
  woven(boat, false),
  woven(stairs, true),
  woven(onward, false),
];
