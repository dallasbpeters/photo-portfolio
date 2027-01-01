import { esc, r2 } from "../rng";
import {
  type Art,
  block,
  nearMiddle,
  onGround,
  onTop,
  pickOf,
  placesFor,
  rules,
  type Sheet,
  type Slab,
  shape,
  sidesOf,
} from "./coverArt";
import { deeper } from "./coverInks";
import { lineThrough } from "./patternCommon";

/** Cover Patterns drawn from scratch: bands, hatching and blocks. */

const POINTS = 90;

/** Thick bands that rise and fall together. */
export const bands: Art = (sheet: Sheet) => {
  const { h, inks, random, scale, w } = sheet;
  const count = Math.max(3, Math.round(9 / scale));
  const [near, far] = [random() * 6.3, random() * 6.3];
  const swing = h * 0.13;
  const lift = (x: number, i: number) =>
    Math.sin((x / w) * 5.2 + near + i * 0.16) * swing +
    Math.sin((x / w) * 2.3 + far) * swing * 0.9;
  const colors = [inks.ground, ...inks.solid.slice(0, 3)];
  const thin = Math.floor(count * (0.35 + random() * 0.3));
  let y = -swing * 2;
  const step = (h + swing * 4) / count;
  const body: string[] = [];
  const from = (top: number, i: number, fill: string) => {
    const edge = Array.from({ length: POINTS + 1 }, (_, n) => {
      const x = (n / POINTS) * (w + 8) - 4;
      return [x, top + lift(x, i)] as [number, number];
    });
    body.push(
      `<path d="${lineThrough(edge)}L${w + 4} ${h}L-4 ${h}Z" fill="${esc(fill)}"/>`
    );
  };
  for (let i = 0; i < count; i += 1) {
    from(y, i, colors[i % colors.length] ?? inks.ground);
    if (i === thin) {
      from(y + step * 0.42, i, inks.accent);
      from(y + step * 0.6, i, colors[i % colors.length] ?? inks.ground);
    }
    y += step * (0.72 + random() * 0.56);
  }
  return onGround(sheet, body.join(""));
};

type Line = readonly [readonly [number, number], readonly [number, number]];

/** Lines across a square: level, upright, or from corner to corner. */
const hatch = (way: number, size: number, count: number): Line[] => {
  const step = size / count;
  if (way < 2) {
    return Array.from({ length: count }, (_, i): Line => {
      const at = (i + 0.5) * step;
      return way === 0
        ? [
            [0, at],
            [size, at],
          ]
        : [
            [at, 0],
            [at, size],
          ];
    });
  }
  return Array.from({ length: count * 2 - 1 }, (_, i): Line => {
    const off = (i + 1 - count) * step;
    const [x1, x2] = [Math.max(0, off), Math.min(size, size + off)];
    const [y1, y2] = [Math.max(0, -off), Math.min(size, size - off)];
    return way === 2
      ? [
          [x1, y1],
          [x2, y2],
        ]
      : [
          [size - x1, y1],
          [size - x2, y2],
        ];
  });
};

/** Squares filled with even lines, each running its own way. */
export const hatching: Art = (sheet: Sheet) => {
  const { h, inks, random, scale, w } = sheet;
  const cols = Math.max(2, Math.round(w / (Math.min(w, h) * 0.25 * scale)));
  const size = w / cols;
  const rows = Math.ceil(h / size);
  const top = (h - rows * size) / 2;
  const colors = inks.solid.slice(0, 3);
  const chosen = Math.floor(random() * cols * rows);
  const way: number[] = [];
  const squares = Array.from({ length: cols * rows }, (_, i) => {
    const x = r2((i % cols) * size);
    const y = r2(top + Math.floor(i / cols) * size);
    // Never the way of the square before it or above it.
    const taken = [i % cols > 0 ? way[i - 1] : -1, way[i - cols]];
    const turn = pickOf(
      [0, 1, 2, 3].filter((n) => !taken.includes(n)),
      random
    );
    way.push(turn);
    const ink = i === chosen ? inks.accent : pickOf(colors, random);
    const all: [number, number, number, number] = [0, 0, size, size];
    const [under, line] =
      random() < 0.35 ? [ink, inks.ground] : [inks.ground, ink];
    const art =
      random() < 0.18 || i === chosen
        ? block(all, ink)
        : block(all, under) +
          rules(hatch(turn, size, 9), line, (size / 9) * 0.42);
    // A picture of its own, so a slanted line ends at the square's edge.
    return `<svg x="${x}" y="${y}" width="${r2(size)}" height="${r2(size)}">${art}</svg>`;
  });
  return onGround(sheet, squares.join(""));
};

const LEVELS = 4;

/** Blocks of different heights, like a city from above. */
export const blocks: Art = (sheet: Sheet) => {
  const { h, inks, random, scale, w } = sheet;
  const size = Math.min(w, h) * 0.17 * scale;
  const step = size * 0.5;
  const places = placesFor(sheet, { tallest: LEVELS * step, u: size, v: size });
  const chosen = nearMiddle(places, sheet);
  const [p, q] = [random() * 6.3, random() * 6.3];
  const [main = inks.sheet, second = main, third = second] = inks.solid;
  const tops = [inks.ground, main, second, third, main];
  const body = places.map((place) => {
    const hill =
      Math.sin((place.x / w) * 5 + p) + Math.cos((place.y / h) * 4 + q);
    const level = Math.min(
      LEVELS,
      Math.max(0, Math.round(1.5 + hill * 0.9 + (random() - 0.5) * 2.4))
    );
    const up = place === chosen ? Math.max(level, 3) : level;
    const slab: Slab = { ...place, rise: up * step, u: size, v: size };
    if (up === 0) {
      return onTop(
        slab,
        rules(
          [
            [
              [0, 0],
              [100, 0],
            ],
            [
              [0, 0],
              [0, 100],
            ],
          ],
          main,
          1.6
        )
      );
    }
    const top = place === chosen ? inks.accent : (tops[up] ?? main);
    // A white block has colored sides: gray ones would be a color of their own.
    const side = top === inks.sheet ? main : top;
    return (
      sidesOf(slab, deeper(side, 0.22), deeper(side, 0.48)) +
      onTop(slab, block([0, 0, 100.4, 100.4], top))
    );
  });
  return onGround(sheet, body.join(""));
};

/** Round a square of 1 by 1, with points enough for its sides to bend. */
const EDGE = Array.from({ length: 16 }, (_, i): readonly [number, number] => {
  const along = (i % 4) / 4;
  const sides = [
    [along, 0],
    [1, along],
    [1 - along, 1],
    [0, 1 - along],
  ] as const;
  return sides[Math.floor(i / 4)] ?? [0, 0];
});

/** A board of checks that swells toward one point. */
export const swell: Art = (sheet: Sheet) => {
  const { h, inks, random, scale, w } = sheet;
  const size = (Math.min(w, h) / 11) * scale;
  // The middle of a dark check, so the swell is even all round it.
  const middle = Math.round((w * (0.3 + random() * 0.4)) / size);
  const near = Math.round((h * (0.35 + random() * 0.3)) / size);
  const row = (middle + near) % 2 === 0 ? near : near + 1;
  const [cx, cy] = [middle * size, row * size];
  const reach = Math.hypot(w, h) * 0.42;
  const push = ([x, y]: readonly [number, number]): [number, number] => {
    const [dx, dy] = [x - cx, y - cy];
    const far = Math.hypot(dx, dy) / reach;
    if (far >= 1 || far === 0) {
      return [x, y];
    }
    const by = 1 + 1.15 * (1 - far) ** 2;
    return [cx + dx * by, cy + dy * by];
  };
  const [cols, rows] = [Math.ceil(w / size) + 1, Math.ceil(h / size) + 1];
  const chosen = row * cols + middle;
  const [main = inks.sheet, second = main] = inks.solid;
  const checks = Array.from({ length: cols * rows }, (_, i) => {
    const [x, y] = [i % cols, Math.floor(i / cols)];
    if ((x + y) % 2 === 1) {
      return "";
    }
    const edge = EDGE.map(([a, b]) =>
      push([(x + a - 0.5) * size, (y + b - 0.5) * size])
    );
    const plain = y % 4 < 2 ? main : second;
    return shape(edge, i === chosen ? inks.accent : plain);
  });
  return onGround(sheet, checks.join(""));
};
