import type { DrawShape } from "./brandDrawingShapes";
import {
  type Art,
  arcPts,
  clamp,
  line,
  num,
  poly,
  randomOf,
  rect,
  TAU,
} from "./cardArtPrimitives";

/**
 * The Data Card's drawings from Square Grid to Barcode (brandDrawingCardArt.ts):
 * grids, lines, tiles and the pixel cloud, sized by its Amount.
 */

export const grid: Art = ({ amount }) => {
  const total = clamp(amount, 2, 30);
  const step = 100 / total;
  return Array.from({ length: total + 1 }, (_, i) => [
    line(i * step, 0, i * step, 100),
    line(0, i * step, 100, i * step),
  ]).flat();
};

/** Boxes seen from a corner, side by side. Some tops are filled. */
export const cubes: Art = ({ amount, seed }) => {
  const random = randomOf(seed);
  const across = clamp(amount, 2, 12);
  const s = 100 / (across * 1.732);
  const half = s * 0.866;
  const shapes: DrawShape[] = [];
  for (let row = 0; row * s * 1.5 < 100 + s; row += 1) {
    for (let column = 0; column <= across; column += 1) {
      const cx = column * half * 2 + (row % 2 ? half : 0);
      const cy = row * s * 1.5;
      shapes.push(
        poly(
          [cx, cy - s, cx + half, cy - s / 2, cx, cy, cx - half, cy - s / 2],
          true,
          {
            fill: random() < 0.22 ? "accent" : null,
          }
        )
      );
      shapes.push(
        poly(
          [
            cx - half,
            cy - s / 2,
            cx - half,
            cy + s / 2,
            cx,
            cy + s,
            cx + half,
            cy + s / 2,
            cx + half,
            cy - s / 2,
          ],
          false
        )
      );
      shapes.push(line(cx, cy, cx, cy + s));
    }
  }
  return shapes;
};

/** One box made of lines, with its far side as dashes. */
export const box: Art = () => [
  rect(16, 36, 48, 48),
  rect(36, 16, 48, 48, { dashed: true }),
  ...(
    [
      [16, 36],
      [64, 36],
      [16, 84],
      [64, 84],
    ] as const
  ).map(([x, y]) => line(x, y, x + 20, y - 20)),
];

/** Squares, one in the other. Shuffle turns each one a little more. */
export const squares: Art = ({ amount, seed }) => {
  const total = clamp(amount, 2, 24);
  return Array.from({ length: total }, (_, k) => {
    const i = k + 1;
    const half = ((i / total) * 90) / 2;
    const turn = ((total - i) * (seed - 1) * 2 * Math.PI) / 180;
    const corner = (x: number, y: number) => [
      50 + x * Math.cos(turn) - y * Math.sin(turn),
      50 + x * Math.sin(turn) + y * Math.cos(turn),
    ];
    return poly(
      [
        ...corner(-half, -half),
        ...corner(half, -half),
        ...corner(half, half),
        ...corner(-half, half),
      ],
      true
    );
  });
};

export const sunburst: Art = ({ amount }) => {
  const total = clamp(amount * 4, 8, 120);
  return Array.from({ length: total }, (_, i) => {
    const angle = (i / total) * TAU;
    const far = i % 2 ? 34 : 46;
    return line(
      50 + Math.cos(angle) * 12,
      50 + Math.sin(angle) * 12,
      50 + Math.cos(angle) * far,
      50 + Math.sin(angle) * far
    );
  });
};

export const spiral: Art = ({ amount }) => {
  const end = clamp(amount, 1, 16) * TAU;
  const pts = [50, 50];
  for (let angle = 0.2; angle <= end; angle += 0.15) {
    const r = (angle / end) * 46;
    pts.push(50 + Math.cos(angle) * r, 50 + Math.sin(angle) * r);
  }
  return [poly(pts, false)];
};

/** Wavy lines from edge to edge. */
export const sine: Art = ({ amount }) => {
  const total = clamp(amount, 2, 30);
  const step = 100 / total;
  return Array.from({ length: total }, (_, i) => {
    const pts: number[] = [];
    for (let x = 0; x <= 100; x += 2.5) {
      pts.push(
        x,
        step / 2 +
          i * step +
          Math.sin((x / 100) * Math.PI * 4 + i * 0.45) * step * 0.9
      );
    }
    return poly(pts, false);
  });
};

export const zigzag: Art = ({ amount }) => {
  const total = clamp(amount, 2, 30);
  const step = 100 / total;
  return Array.from({ length: total }, (_, i) => {
    const y = step / 2 + i * step;
    const pts: number[] = [];
    for (let k = 0; k <= 20; k += 1) {
      pts.push(k * 5, y + (k % 2 ? -step * 0.3 : step * 0.3));
    }
    return poly(pts, false);
  });
};

export const hatch: Art = ({ amount }) => {
  const total = clamp(amount * 2, 4, 60);
  const step = 200 / total;
  return Array.from({ length: total + 1 }, (_, i) =>
    line(i * step - 100, 100, i * step, 0)
  );
};

export const cross: Art = ({ amount }) => {
  const total = clamp(amount, 2, 24);
  const step = 100 / total;
  const arm = step * 0.22;
  const shapes: DrawShape[] = [];
  for (let row = 0; row < total; row += 1) {
    for (let column = 0; column < total; column += 1) {
      const cx = step / 2 + column * step;
      const cy = step / 2 + row * step;
      shapes.push(line(cx - arm, cy, cx + arm, cy));
      shapes.push(line(cx, cy - arm, cx, cy + arm));
    }
  }
  return shapes;
};

/** Square tiles, each with two quarter circles. Shuffle turns the tiles. */
export const tiles: Art = ({ amount, seed }) => {
  const random = randomOf(seed);
  const total = clamp(amount, 2, 20);
  const s = 100 / total;
  const h = s / 2;
  const q = Math.PI / 2;
  const shapes: DrawShape[] = [];
  for (let row = 0; row < total; row += 1) {
    for (let column = 0; column < total; column += 1) {
      const x = column * s;
      const y = row * s;
      const pair: [number, number, number, number][] =
        random() < 0.5
          ? [
              [x, y, 0, q],
              [x + s, y + s, -q, -Math.PI],
            ]
          : [
              [x + s, y, Math.PI, q],
              [x, y + s, -q, 0],
            ];
      for (const [cx, cy, from, to] of pair) {
        shapes.push(poly(arcPts(cx, cy, h, h, from, to), false));
      }
    }
  }
  return shapes;
};

/** Solid squares, few at the top and many at the bottom. */
export const pixels: Art = ({ amount, seed }) => {
  const random = randomOf(seed);
  const side = clamp(amount * 2, 6, 40);
  const s = 100 / side;
  const shapes: DrawShape[] = [];
  for (let row = 0; row < side; row += 1) {
    for (let column = 0; column < side; column += 1) {
      if (random() < ((row + 1) / side) ** 1.6) {
        shapes.push(
          rect(column * s, row * s, s + 0.05, s + 0.05, {
            fill: random() < 0.12 ? "accent" : "line",
            stroke: null,
          })
        );
      }
    }
  }
  return shapes;
};

export const triangles: Art = ({ amount, seed }) => {
  const random = randomOf(seed);
  const total = clamp(amount, 2, 20);
  const s = 100 / total;
  const shapes: DrawShape[] = [];
  for (let row = 0; row < total; row += 1) {
    for (let column = 0; column < total; column += 1) {
      const x = column * s;
      const y = row * s;
      shapes.push(
        poly(
          [
            x + s * 0.08,
            y + s * 0.92,
            x + s / 2,
            y + s * 0.08,
            x + s * 0.92,
            y + s * 0.92,
          ],
          true,
          { fill: random() < 0.15 ? "accent" : "line", stroke: null }
        )
      );
    }
  }
  return shapes;
};

/** Half circles in rows. Shuffle turns some of them over. */
export const halves: Art = ({ amount, seed }) => {
  const random = randomOf(seed);
  const total = clamp(amount, 2, 20);
  const s = 100 / total;
  const r = s * 0.46;
  const shapes: DrawShape[] = [];
  for (let row = 0; row < total; row += 1) {
    for (let column = 0; column < total; column += 1) {
      const cx = s / 2 + column * s;
      const cy = s / 2 + row * s;
      const up = random() < 0.5;
      shapes.push(
        poly(arcPts(cx, cy, r, r, Math.PI, up ? TAU : 0), true, {
          fill: random() < 0.15 ? "accent" : "line",
          stroke: null,
        })
      );
    }
  }
  return shapes;
};

/** The 4×4 ordered dither the brand's pixel art steps its colors with. */
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

/** Smooth repeatable noise, 0–1, on a grid of cells `scale` apart. */
const noiseOf = (seed: number, cells: number, scale: number) => {
  const size = Math.ceil(cells / Math.max(1, scale)) + 2;
  const random = randomOf(seed * 31 + 7);
  const knots = Array.from({ length: size * size }, () => random());
  const at = (i: number, j: number) =>
    knots[clamp(j, 0, size - 1) * size + clamp(i, 0, size - 1)] ?? 0;
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (column: number, row: number) => {
    const x = column / Math.max(1, scale);
    const y = row / Math.max(1, scale);
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = ease(x - i);
    const w = ease(y - j);
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
    const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    return top + (bottom - top) * w;
  };
};

/** How close a cell is to the side the cloud rises from, 0–1. */
const nearness = (from: string, u: number, v: number): number => {
  switch (from) {
    case "top":
      return 1 - v;
    case "right":
      return u;
    case "left":
      return 1 - u;
    case "center":
      return 1 - Math.min(1, Math.hypot(u - 0.5, v - 0.5) * 1.6);
    case "all":
      return 0.75;
    default:
      return v;
  }
};

/**
 * A cloud of squares on a grid, as in the brand's pixel art. Each square
 * takes one of the cloud colors, deepest to lightest, and the colors meet in
 * a stepped dither. Its colors are its own, so its paint is a color, not a
 * role (brandDrawings.ts reads `color`).
 */
/** The deepest tone a cell's value clears, or -1 for none. */
const toneAt = (value: number, levels: number[], wobble: number) => {
  for (let k = levels.length - 1; k >= 0; k -= 1) {
    if (value > (levels[k] ?? 1) + wobble) {
      return k;
    }
  }
  return -1;
};

const BAYER_WOBBLE = 0.22;

export const cloud: Art = ({ count, seed, v }) => {
  const set = String(v.cloudColors ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
  const tones: (string | null)[] = set.length > 0 ? set : [null, null];
  const cells = clamp(Math.round(count * 6), 12, 120);
  const s = 100 / cells;
  const big = noiseOf(seed, cells, cells / 4.5);
  const mid = noiseOf(seed + 7, cells, cells / 11);
  const fine = noiseOf(seed + 13, cells, cells / 27);
  const lift = (clamp(num(v.cloudDensity, 50), 0, 100) - 50) / 160;
  const step = 0.34 / tones.length;
  const levels = tones.map((_, i) => 0.4 - lift + i * step);
  const from = String(v.cloudFrom ?? "bottom");
  const shapes: DrawShape[] = [];
  for (let row = 0; row < cells; row += 1) {
    for (let column = 0; column < cells; column += 1) {
      const value =
        (big(column, row) * 0.6 +
          mid(column, row) * 0.28 +
          fine(column, row) * 0.12) *
        (0.3 + nearness(from, column / cells, row / cells) * 1.1);
      const order = BAYER[row % 4]?.[column % 4] ?? 0;
      const k = toneAt(
        value,
        levels,
        ((order + 0.5) / 16 - 0.5) * BAYER_WOBBLE
      );
      if (k < 0) {
        continue;
      }
      const tone = tones[k];
      // With no colors set: the accent deepest, the line lighter.
      shapes.push(
        rect(column * s, row * s, s + 0.04, s + 0.04, {
          ...(tone ? { color: tone } : {}),
          fill: k === 0 ? "accent" : "line",
          stroke: null,
        })
      );
    }
  }
  return shapes;
};

/** Upright bars of many widths, from edge to edge. */
export const barcode: Art = ({ amount, seed }) => {
  const random = randomOf(seed);
  const total = clamp(amount * 4, 8, 120);
  const widths = Array.from({ length: total }, () => 0.3 + random());
  const sum = widths.reduce((a, b) => a + b, 0);
  let x = 0;
  const shapes: DrawShape[] = [];
  widths.forEach((width, i) => {
    const w = (width / sum) * 100;
    if (i % 2 === 0) {
      shapes.push(rect(x, 0, w, 100, { fill: "line", stroke: null }));
    }
    x += w;
  });
  return shapes;
};
