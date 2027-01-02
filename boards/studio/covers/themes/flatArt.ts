import { block, type Point as P, run } from "./linework";
import { lightOf, type Tone } from "./themeColors";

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

/** Below this a ground is too dark for ink to show on it. */
const DARK = 0.05;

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

/** What a picture can be drawn in and still be seen on a ground. */
const on = ({ ground }: Tone, base: Base) => {
  const unless = (color: string, other: string) =>
    ground === color ? other : color;
  return {
    dark: lightOf(ground) < DARK ? base.second : base.ink,
    light: unless(base.paper, base.second),
    pop: unless(base.accent, base.second),
    side: unless(base.main, base.second),
  };
};

const shape = (...points: P[]): string => run(points, true);

/** A folded bird, its wings up. */
const bird: FlatArt = (_w, _h, tone, base) => {
  const { dark, light, pop, side } = on(tone, base);
  return [
    { color: dark, d: shape([440, 560], [250, 60], [620, 500]) },
    { color: side, d: shape([250, 590], [610, 480], [960, 560], [520, 740]) },
    { color: light, d: shape([420, 570], [800, 40], [700, 610]) },
    { color: pop, d: shape([250, 590], [420, 690], [90, 360]) },
    { color: dark, d: shape([90, 360], [150, 440], [10, 430]) },
  ];
};

/** Three peaks, lit from one side. */
const peaks: FlatArt = (_w, _h, tone, base) => {
  const { dark, light, pop, side } = on(tone, base);
  return [
    { color: dark, d: shape([330, 820], [610, 150], [1000, 820]) },
    { color: side, d: shape([330, 820], [610, 150], [560, 820]) },
    { color: light, d: shape([526, 350], [610, 150], [726, 350], [640, 300]) },
    { color: side, d: shape([0, 820], [270, 380], [520, 820]) },
    { color: pop, d: shape([0, 820], [270, 380], [210, 820]) },
    { color: light, d: shape([680, 820], [850, 560], [1000, 820]) },
  ];
};

/** A boat under two sails. */
const boat: FlatArt = (_w, _h, tone, base) => {
  const { dark, light, pop, side } = on(tone, base);
  return [
    { color: light, d: shape([520, 40], [520, 600], [880, 600]) },
    { color: pop, d: shape([480, 160], [480, 600], [210, 600]) },
    { color: side, d: shape([90, 650], [930, 650], [790, 830], [250, 830]) },
    {
      color: dark,
      d: block(0, 870, 1000, 26) + block(180, 930, 640, 26),
    },
  ];
};

/** A bridge hung from two towers. */
const bridge: FlatArt = (_w, _h, tone, base) => {
  const { dark, light, pop, side } = on(tone, base);
  const cables = [290, 710].flatMap((x) =>
    [-1, 1].flatMap((way) =>
      [70, 140, 210].map((far, i) => {
        const top = 200 + i * -30;
        const end = x + way * far;
        return shape(
          [x, top],
          [x, top + 16],
          [end, 600],
          [end + way * 10, 600]
        );
      })
    )
  );
  return [
    { color: light, d: cables.join("") },
    { color: side, d: block(268, 100, 44, 740) + block(688, 100, 44, 740) },
    { color: dark, d: block(0, 600, 1000, 46) },
    { color: pop, d: block(430, 536, 140, 64) },
  ];
};

/** A few buildings from above, one of them picked out. */
const towers: FlatArt = (_w, _h, tone, base) => {
  const { dark, light, pop, side } = on(tone, base);
  const at = iso(500, 600, 300);
  const heights = [
    [0.5, 1.15, 0.4],
    [0.9, 0.35, 0.75],
    [0.3, 0.7, 0.2],
  ];
  return heights.flatMap((row, j) =>
    row.flatMap((h, i) => {
      const f = faces(at, {
        d: 0.4,
        h,
        w: 0.4,
        x: i * 0.52 - 0.75,
        y: j * 0.52 - 0.75,
        z: 0,
      });
      return [
        { color: side, d: f.left },
        { color: dark, d: f.right },
        { color: i === 1 && j === 0 ? pop : light, d: f.top },
      ];
    })
  );
};

/** Steps up to one block: a stage at a time. */
const steps: FlatArt = (w, h, tone, base) => {
  const s = Math.min(w / 2.6, h / 2.3);
  const at = iso(w / 2, h * 0.5 + s * 0.1, s);
  const { dark, light, pop, side } = on(tone, base);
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
      { color: dark, d: f.right },
      { color: i === 0 ? pop : light, d: f.top },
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

/**
 * Each theme starts on one of its own (CoverTheme.first). None is a page, a
 * table or a screen: five themes once opened on the same stack of paper.
 */
export const FLAT: readonly FlatArt[] = [
  bird,
  peaks,
  boat,
  bridge,
  towers,
  steps,
].map(fitted);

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
