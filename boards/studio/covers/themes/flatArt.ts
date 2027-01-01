import { block, type Point as P, run } from "./linework";
import type { Tone } from "./themeColors";

/**
 * Flat pictures made of a few shapes, for the themes that put a picture where
 * a photo or a drawn scene could go. Each part is one color, so it takes the
 * cover's own.
 */

export interface FlatPart {
  color: string;
  d: string;
}

export type FlatArt = (
  w: number,
  h: number,
  tone: Tone,
  base: Base
) => FlatPart[];

/** The colors every flat picture can use besides its ground's. */
export interface Base {
  accent: string;
  ink: string;
  main: string;
  paper: string;
  second: string;
}

/** A point in a drawing seen from above: across, back and up. */
const iso =
  (cx: number, cy: number, s: number) =>
  (x: number, y: number, z = 0): P => [
    cx + (x - y) * s * 0.866,
    cy + (x + y) * s * 0.5 - z * s,
  ];

type At = ReturnType<typeof iso>;
interface Solid {
  d: number;
  h: number;
  w: number;
  x: number;
  y: number;
  z: number;
}

/** A box's top, left and right faces. */
const faces = (
  at: At,
  b: Solid
): { left: string; right: string; top: string } => {
  const [x1, y1, z1] = [b.x + b.w, b.y + b.d, b.z + b.h];
  return {
    left: run(
      [at(b.x, y1, z1), at(x1, y1, z1), at(x1, y1, b.z), at(b.x, y1, b.z)],
      true
    ),
    right: run(
      [at(x1, b.y, z1), at(x1, y1, z1), at(x1, y1, b.z), at(x1, b.y, b.z)],
      true
    ),
    top: run(
      [at(b.x, b.y, z1), at(x1, b.y, z1), at(x1, y1, z1), at(b.x, y1, z1)],
      true
    ),
  };
};

/** A strip lying on a top face, from one corner fraction to another. */
const strip = (
  at: At,
  b: Solid,
  [u0, v0, u1, v1]: readonly [number, number, number, number]
): string => {
  const z = b.z + b.h;
  const p = (u: number, v: number) => at(b.x + b.w * u, b.y + b.d * v, z);
  return run([p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1)], true);
};

const TEXT_LINES = [0.34, 0.46, 0.58, 0.7, 0.82];

/** A stack of pages, the top one with a marked line. */
const pages: FlatArt = (w, h, tone, base) => {
  const s = Math.min(w / 2.3, h / 2.05);
  const at = iso(w / 2, h * 0.5 - s * 0.28, s);
  const sheet = (i: number): Solid => ({
    d: 1.25,
    h: 0.07,
    w: 1,
    x: -0.5 + (i % 2) * 0.05,
    y: -0.6 + (i % 3) * 0.04,
    z: i * 0.1,
  });
  const side = tone.ground === base.main ? base.second : base.main;
  const stack = [0, 1, 2, 3, 4, 5].flatMap((i) => {
    const f = faces(at, sheet(i));
    return [
      { color: side, d: f.left },
      { color: base.ink, d: f.right },
      { color: base.paper, d: f.top },
    ];
  });
  const top = sheet(5);
  return [
    ...stack,
    { color: base.ink, d: strip(at, top, [0.14, 0.12, 0.62, 0.22]) },
    {
      color: side,
      d: TEXT_LINES.filter((v) => v !== 0.58)
        .map((v, i) =>
          strip(at, top, [0.14, v, i === 3 ? 0.56 : 0.86, v + 0.045])
        )
        .join(""),
    },
    {
      color: tone.ground === base.accent ? base.second : base.accent,
      d: strip(at, top, [0.1, 0.55, 0.9, 0.66]),
    },
  ];
};

/** A table of results, one cell lifted out of it. */
const results: FlatArt = (w, h, tone, base) => {
  const s = Math.min(w / 2.7, h / 2.0);
  const at = iso(w / 2, h * 0.5 - s * 0.45, s);
  const slab: Solid = { d: 1.5, h: 0.16, w: 1.5, x: -0.75, y: -0.45, z: 0 };
  const f = faces(at, slab);
  const side = tone.ground === base.main ? base.second : base.main;
  const cells = [0, 1, 2, 3].flatMap((i) =>
    [0, 1, 2, 3].map((j) => [i, j] as const)
  );
  const lifted: Solid = {
    d: 1.5 / 4 - 0.06,
    h: 0.16,
    w: 1.5 / 4 - 0.06,
    x: -0.75 + (1.5 / 4) * 2 + 0.03,
    y: -0.45 + (1.5 / 4) * 1 + 0.03,
    z: 0.52,
  };
  const up = faces(at, lifted);
  const pop = tone.ground === base.accent ? base.second : base.accent;
  return [
    { color: side, d: f.left },
    { color: base.ink, d: f.right },
    { color: tone.ground === base.paper ? base.second : base.paper, d: f.top },
    {
      color: side,
      d: cells
        .filter(([, j]) => j === 0)
        .map(([i]) => strip(at, slab, [i / 4 + 0.03, 0.03, i / 4 + 0.22, 0.22]))
        .join(""),
    },
    {
      color: base.ink,
      d: cells
        .filter(([i, j]) => j > 0 && !(i === 2 && j === 1))
        .map(([i, j]) =>
          strip(at, slab, [
            i / 4 + 0.05,
            j / 4 + 0.105,
            i / 4 + 0.2,
            j / 4 + 0.145,
          ])
        )
        .join(""),
    },
    { color: side, d: strip(at, slab, [0.52, 0.27, 0.73, 0.48]) },
    { color: pop, d: up.top },
    { color: side, d: up.left },
    { color: base.ink, d: up.right },
  ];
};

/** Steps up to one block: a stage at a time. */
const steps: FlatArt = (w, h, tone, base) => {
  const s = Math.min(w / 2.6, h / 2.3);
  const at = iso(w / 2, h * 0.5 + s * 0.1, s);
  const side = tone.ground === base.main ? base.second : base.main;
  const pop = tone.ground === base.accent ? base.second : base.accent;
  return [0, 1, 2, 3].flatMap((i) => {
    const b: Solid = {
      d: 1,
      h: 0.28 * (4 - i),
      w: 0.4,
      x: -0.8 + i * 0.4,
      y: -0.5,
      z: 0,
    };
    const f = faces(at, b);
    return [
      { color: side, d: f.left },
      { color: base.ink, d: f.right },
      { color: i === 0 ? pop : base.paper, d: f.top },
    ];
  });
};

const PAIR = /(-?[\d.]+) (-?[\d.]+)/g;

/** Drawn at any size, then made as large as the box allows and centered. */
const fitted =
  (art: FlatArt): FlatArt =>
  (w, h, tone, base) => {
    const parts = art(1000, 1000, tone, base);
    const all = parts.flatMap(({ d }) =>
      [...d.matchAll(PAIR)].map((m) => [Number(m[1]), Number(m[2])] as const)
    );
    const xs = all.map(([x]) => x);
    const ys = all.map(([, y]) => y);
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    const [wide, tall] = [Math.max(...xs) - left, Math.max(...ys) - top];
    const scale = Math.min(w / wide, h / tall);
    const at = (v: number) => Math.round(v * 10) / 10;
    return parts.map((part) => ({
      ...part,
      d: part.d.replace(PAIR, (_, x: string, y: string) => {
        const px = (w - wide * scale) / 2 + (Number(x) - left) * scale;
        const py = (h - tall * scale) / 2 + (Number(y) - top) * scale;
        return `${at(px)} ${at(py)}`;
      }),
    }));
  };

export const FLAT: readonly FlatArt[] = [pages, results, steps].map(fitted);

/** Bands that widen and narrow like grain, for a ground in two colors. */
export const grain = (w: number, h: number, seed: number): string => {
  const bands = 9;
  const points = 24;
  const edge = (i: number, k: number): P => {
    const x = k / points;
    const a = Math.sin(x * 4.2 + i * 0.7 + seed) * 0.045;
    const b = Math.sin(x * 9.5 - i * 1.3 + seed * 2.1) * 0.022;
    return [x * w, h * (i / (bands * 2) + a + b)];
  };
  return Array.from({ length: bands + 2 }, (_, j) => {
    const i = j * 2 - 1;
    const over = Array.from({ length: points + 1 }, (__, k) => edge(i, k));
    const under = Array.from({ length: points + 1 }, (__, k) => {
      const [x, y] = edge(i + 1, k);
      return [x, y - h * 0.018 * (1 + Math.sin(k * 0.6 + i + seed))] as P;
    });
    return run(cut([...over, ...under.reverse()], h), true);
  }).join("");
};

/** Kept inside the box: a vector layer is as tall as its cover. */
const cut = (points: P[], h: number): P[] =>
  points.map(([x, y]) => [x, Math.max(0, Math.min(h, y))]);

/** Close lines out from a point past the foot, as a strip down the side. */
export const spokes = (
  w: number,
  h: number,
  seed: number
): { few: string; many: string } => {
  const [ox, oy] = [w * 0.1, h * 1.12];
  const count = 64;
  const many: string[] = [];
  const few: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const jitter = Math.sin(i * 12.9898 + seed * 78.233) * 0.35;
    const t = (i + 0.5 + jitter) / count;
    // Across the top first, then down the right side.
    const way = t * (w + h);
    const end: P = way < w ? [way, 0] : [w, way - w];
    const start = intoBox([ox, oy], end, h);
    if (!start) {
      continue;
    }
    const wide = (0.6 + Math.abs(jitter) * 3) * (Math.min(w, h) / 320);
    const line = run(
      [
        [start[0], start[1]],
        [end[0], end[1]],
        [Math.min(w, end[0] + wide * 2), end[1] + (way < w ? 0 : wide * 2)],
      ],
      true
    );
    (i % 7 === 3 ? few : many).push(line);
  }
  return { few: few.join(""), many: many.join("") };
};

/** Where a line from below the box comes up through its foot. */
const intoBox = (from: P, to: P, h: number): P | null => {
  const t = (h - from[1]) / (to[1] - from[1]);
  return t > 0 && t < 1 ? [from[0] + (to[0] - from[0]) * t, h] : null;
};

/** Bars that start a step further along each row. */
export const bars = (
  w: number,
  h: number,
  rowsOf: number
): { bar: string; head: string }[] => {
  const tall = h / rowsOf;
  return Array.from({ length: rowsOf }, (_, i) => {
    const x = (w * 0.62 * i) / rowsOf;
    return {
      bar: block(x + tall, i * tall, Math.max(0, w - x - tall), tall),
      head: block(x, i * tall, tall, tall),
    };
  });
};
