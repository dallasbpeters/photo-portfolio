import type { StudioValues } from "../types";
import type { DrawShape } from "./brandDrawingShapes";

/**
 * The rest of the Data Card's drawings (its Drawing function, DataCard in
 * the Framer project), on the same 100 by 100 square with the card's own
 * numbers: Rings to Barcode. They share the card's two inputs, Numbers and
 * Amount, and Cloud has its colors, side and density. The brand guide's
 * seven, with a setting for every number, are in brandDrawingShapes.ts.
 *
 * Curves the tool can't draw as one shape (arcs, ovals, a column's round
 * foot) are traced as polygons, close enough that the joins don't show.
 */

export type CardArtKind =
  | "arcs"
  | "barcode"
  | "bars"
  | "box"
  | "circles"
  | "cloud"
  | "coil"
  | "columns"
  | "cross"
  | "cubes"
  | "donut"
  | "funnel"
  | "gauge"
  | "globe"
  | "grid"
  | "halves"
  | "hatch"
  | "line"
  | "orbits"
  | "pixels"
  | "radar"
  | "rays"
  | "rings"
  | "scatter"
  | "sine"
  | "spiral"
  | "squares"
  | "stripes"
  | "sunburst"
  | "tiles"
  | "triangles"
  | "venn"
  | "waves"
  | "zigzag";

/** In the card's Drawing list order; the label is the card's name. */
export const CARD_ART: { label: string; value: CardArtKind }[] = [
  { label: "Rings", value: "rings" },
  { label: "Globe", value: "globe" },
  { label: "Circle Grid", value: "circles" },
  { label: "Loose Circles", value: "orbits" },
  { label: "Arcs", value: "arcs" },
  { label: "Coil", value: "coil" },
  { label: "Columns", value: "columns" },
  { label: "Bars", value: "bars" },
  { label: "Rays", value: "rays" },
  { label: "Stripes", value: "stripes" },
  { label: "Wave Ball", value: "waves" },
  { label: "Donut", value: "donut" },
  { label: "Line Chart", value: "line" },
  { label: "Radar", value: "radar" },
  { label: "Gauge", value: "gauge" },
  { label: "Funnel", value: "funnel" },
  { label: "Venn", value: "venn" },
  { label: "Scatter", value: "scatter" },
  { label: "Square Grid", value: "grid" },
  { label: "Cubes", value: "cubes" },
  { label: "Wire Box", value: "box" },
  { label: "Nested Squares", value: "squares" },
  { label: "Sunburst", value: "sunburst" },
  { label: "Spiral", value: "spiral" },
  { label: "Wave Lines", value: "sine" },
  { label: "Zigzag", value: "zigzag" },
  { label: "Hatch", value: "hatch" },
  { label: "Cross Grid", value: "cross" },
  { label: "Arc Tiles", value: "tiles" },
  { label: "Pixels", value: "pixels" },
  { label: "Triangles", value: "triangles" },
  { label: "Half Circles", value: "halves" },
  { label: "Cloud", value: "cloud" },
  { label: "Barcode", value: "barcode" },
];

/** Drawings that read the Numbers field. */
export const NUMBER_ART = new Set<CardArtKind>([
  "bars",
  "circles",
  "columns",
  "donut",
  "funnel",
  "gauge",
  "line",
  "radar",
  "rays",
  "rings",
  "venn",
]);

/** Drawings that read the Amount. */
export const COUNT_ART = new Set<CardArtKind>([
  "arcs",
  "barcode",
  "circles",
  "cloud",
  "coil",
  "cross",
  "cubes",
  "globe",
  "grid",
  "halves",
  "hatch",
  "orbits",
  "pixels",
  "scatter",
  "sine",
  "spiral",
  "squares",
  "stripes",
  "sunburst",
  "tiles",
  "triangles",
  "waves",
  "zigzag",
]);

/** The card crops these to fill their space ("slice", or stretched). */
export const CARD_FILLS = new Set<CardArtKind>([
  "arcs",
  "barcode",
  "cloud",
  "cross",
  "cubes",
  "grid",
  "halves",
  "hatch",
  "orbits",
  "pixels",
  "sine",
  "stripes",
  "tiles",
  "triangles",
  "zigzag",
]);

/** Drawings a shuffle changes. */
export const CARD_SHUFFLED = new Set<CardArtKind>([
  "arcs",
  "barcode",
  "cloud",
  "cubes",
  "halves",
  "orbits",
  "pixels",
  "scatter",
  "squares",
  "tiles",
  "triangles",
]);

const TAU = Math.PI * 2;

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

const num = (value: unknown, fallback: number): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

/** The card's small repeatable random numbers, so a shuffle matches it. */
const randomOf = (seed: number) => {
  let state = Math.floor(seed) * 9301 + 49_297;
  return () => {
    state = (state * 9301 + 49_297) % 233_280;
    return state / 233_280;
  };
};

const line = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  extra: Partial<DrawShape> = {}
): DrawShape =>
  ({ stroke: "line", t: "line", x1, x2, y1, y2, ...extra }) as DrawShape;

const circle = (
  x: number,
  y: number,
  r: number,
  extra: Partial<DrawShape> = {}
): DrawShape =>
  ({ r, stroke: "line", t: "circle", x, y, ...extra }) as DrawShape;

const poly = (
  pts: number[],
  closed: boolean,
  extra: Partial<DrawShape> = {}
): DrawShape =>
  ({ closed, pts, stroke: "line", t: "poly", ...extra }) as DrawShape;

const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Partial<DrawShape> = {}
) => poly([x, y, x + w, y, x + w, y + h, x, y + h], true, extra);

/** Points along an oval from one angle to another (screen angles, y down). */
const arcPts = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  from: number,
  to: number
): number[] => {
  const steps = Math.max(4, Math.ceil((Math.abs(to - from) / TAU) * 64));
  const pts: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = from + ((to - from) * i) / steps;
    pts.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
  }
  return pts;
};

const oval = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  extra: Partial<DrawShape> = {}
) => poly(arcPts(cx, cy, rx, ry, 0, TAU).slice(0, -2), true, extra);

interface Inputs {
  amount: number;
  count: number;
  seed: number;
  top: number;
  v: StudioValues;
  values: number[];
}

type Art = (inputs: Inputs) => DrawShape[];

/** Circles that share their lowest point. The biggest number is the biggest. */
const rings: Art = ({ top, values }) =>
  [...values]
    .sort((a, b) => b - a)
    .map((value) => {
      const r = Math.max(4, (Math.sqrt(value / top) * 96) / 2);
      return circle(50, 98 - r, r);
    });

const globe: Art = ({ amount }) => {
  const lines = clamp(amount, 1, 12);
  const shapes = [circle(50, 50, 46)];
  for (let i = 1; i <= lines; i += 1) {
    shapes.push(
      oval(50, 50, 46 * Math.cos((i / (lines + 1)) * (Math.PI / 2)), 46)
    );
  }
  shapes.push(line(50, 4, 50, 96));
  return shapes;
};

/** Rows of circles that overlap. The first number is how many are filled. */
const circles: Art = ({ amount, values }) => {
  const columns = clamp(amount, 2, 10);
  const rows = Math.max(2, Math.round(columns * 0.6));
  const step = 92 / columns;
  const filled = Math.round(values[0] ?? 0);
  const startY = 50 - ((rows - 1) * step) / 2;
  const shapes: DrawShape[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const on = row * columns + column < filled;
      shapes.push(
        circle(4 + step / 2 + column * step, startY + row * step, step * 0.72, {
          fill: on ? "accent" : null,
          fillOpacity: 0.9,
        })
      );
    }
  }
  return shapes;
};

const orbits: Art = ({ amount, seed }) => {
  const random = randomOf(seed);
  return Array.from({ length: clamp(amount, 2, 12) }, () => {
    const r = 14 + random() * 34;
    return circle(10 + random() * 80, 10 + random() * 80, r);
  });
};

/** Curves around the lower left corner, each with one dot on it. */
const arcs: Art = ({ amount, seed }) => {
  const random = randomOf(seed);
  const total = clamp(amount, 2, 12);
  const step = 118 / total;
  const shapes = [line(0, 100, 100, 0)];
  for (let i = 1; i <= total; i += 1) {
    const r = i * step;
    const angle = (0.15 + random() * 0.7) * (Math.PI / 2);
    shapes.push(circle(0, 100, r));
    shapes.push(
      circle(Math.cos(angle) * r, 100 - Math.sin(angle) * r, 1.6, {
        fill: "accent",
        stroke: null,
      })
    );
  }
  return shapes;
};

/** Flat rings, one above the other. */
const coil: Art = ({ amount }) => {
  const total = clamp(amount, 2, 16);
  const step = 80 / (total - 1);
  return Array.from({ length: total }, (_, i) =>
    oval(50, 10 + i * step, 32, Math.min(7, step * 0.45))
  );
};

/** Round posts. A taller post is a bigger number. */
const columns: Art = ({ top, values }) => {
  const step = 92 / values.length;
  const rx = step * 0.4;
  const ry = rx * 0.4;
  const base = 92 - ry;
  return values.flatMap((value, i) => {
    const cx = 4 + step / 2 + i * step;
    const height = Math.max(4, (value / top) * 70);
    // The post's side and its round foot, filled; then its top, open.
    const body = [
      cx - rx,
      base - height,
      ...arcPts(cx, base, rx, ry, Math.PI, 0),
      cx + rx,
      base - height,
    ];
    return [
      poly(body, true, { fill: "line", stroke: null }),
      oval(cx, base - height, rx, ry, { fill: "accent" }),
    ];
  });
};

const bars: Art = ({ top, values }) => {
  const step = 92 / values.length;
  return values.map((value, i) => {
    const height = Math.max(1, (value / top) * 90);
    return rect(4 + i * step + step * 0.14, 96 - height, step * 0.72, height, {
      fill: value === top ? "accent" : "line",
      stroke: null,
    });
  });
};

/** Lines from one point at the bottom. A longer line is a bigger number. */
const rays: Art = ({ top, values }) => {
  const spread = Math.PI * 0.8;
  const shapes = values.map((value, i) => {
    const share = values.length === 1 ? 0.5 : i / (values.length - 1);
    const angle = Math.PI / 2 + spread / 2 - share * spread;
    const length = 20 + (value / top) * 74;
    const hot = value === top;
    return line(
      50,
      98,
      50 + Math.cos(angle) * length,
      98 - Math.sin(angle) * length,
      { stroke: hot ? "accent" : "line", widthScale: hot ? 2 : 1 }
    );
  });
  shapes.push(circle(50, 98, 1.4, { fill: "line", stroke: null }));
  return shapes;
};

/** Thick lines from edge to edge. */
const stripes: Art = ({ amount }) => {
  const total = clamp(amount, 2, 60);
  const band = 100 / (total * 2 - 1);
  return Array.from({ length: total }, (_, i) =>
    rect(0, i * band * 2, 100, band, { fill: "accent", stroke: null })
  );
};

/** A point kept inside the ball: one outside moves in to its edge. */
const inBall = (x: number, y: number): [number, number] => {
  const dx = x - 50;
  const dy = y - 50;
  const d = Math.hypot(dx, dy);
  return d <= 46 ? [x, y] : [50 + (dx / d) * 46, 50 + (dy / d) * 46];
};

/** A ball made of wavy lines: each line a band, kept inside the ball. */
const waves: Art = ({ amount }) => {
  const total = clamp(amount, 3, 30);
  const step = 96 / total;
  const half = (step * 0.45) / 2;
  return Array.from({ length: total }, (_, i) => {
    const y = 2 + step / 2 + i * step;
    const upper: number[] = [];
    const lower: number[] = [];
    for (let x = 0; x <= 100; x += 1) {
      const mid = y + Math.sin((x / 100) * Math.PI * 3 + i * 0.5) * step;
      upper.push(...inBall(x, mid - half));
      lower.unshift(...inBall(x, mid + half));
    }
    return poly([...upper, ...lower], true, { fill: "line", stroke: null });
  });
};

/** A ring cut into parts. One number alone is a share of 100. */
const donut: Art = ({ values }) => {
  const first = values[0] ?? 0;
  const parts =
    values.length === 1 ? [first, Math.max(0, 100 - first)] : values;
  const sum = parts.reduce((a, b) => a + b, 0) || 1;
  const hot = values.length === 1 ? 0 : parts.indexOf(Math.max(...parts));
  let from = -Math.PI / 2;
  const shapes: DrawShape[] = [];
  parts.forEach((value, i) => {
    const sweep = (value / sum) * TAU;
    if (sweep > 0.06) {
      shapes.push(
        poly(arcPts(50, 50, 38, 38, from, from + sweep - 0.05), false, {
          plain: true,
          stroke: i === hot ? "accent" : "line",
          unitWidth: 12,
        })
      );
    }
    from += sweep;
  });
  return shapes;
};

/** A line that goes up and down with the numbers. */
const lineChart: Art = ({ top, values }) => {
  const step = 88 / Math.max(1, values.length - 1);
  const pts = values.flatMap((value, i) => [
    6 + i * step,
    92 - (value / top) * 80,
  ]);
  const end = 6 + (values.length - 1) * step;
  return [
    poly([6, 96, ...pts, end, 96], true, {
      fill: "accent",
      fillOpacity: 0.3,
      stroke: null,
    }),
    poly(pts, false),
    ...values.map((value, i) =>
      circle(6 + i * step, 92 - (value / top) * 80, 1.5, {
        fill: "line",
        stroke: null,
      })
    ),
  ];
};

/** A web. Each number is a point on one arm. */
const radar: Art = ({ top, values }) => {
  const arms = Math.max(3, values.length);
  const at = (i: number, r: number) => {
    const angle = -Math.PI / 2 + (i / arms) * TAU;
    return [50 + Math.cos(angle) * r, 50 + Math.sin(angle) * r];
  };
  const ring = (r: number) =>
    Array.from({ length: arms }, (_, i) => at(i, r)).flat();
  const shapes = [15, 30, 45].map((r) => poly(ring(r), true));
  for (let i = 0; i < arms; i += 1) {
    const [x = 50, y = 50] = at(i, 45);
    shapes.push(line(50, 50, x, y));
  }
  shapes.push(
    poly(
      Array.from({ length: arms }, (_, i) =>
        at(i, 6 + ((values[i % values.length] ?? 0) / top) * 39)
      ).flat(),
      true,
      { fill: "accent", fillOpacity: 0.45, stroke: "accent", widthScale: 2 }
    )
  );
  return shapes;
};

/** A half ring. The first number is how much of each 100 is full. */
const gauge: Art = ({ values }) => {
  const share = clamp(values[0] ?? 0, 0, 100) / 100;
  const end = Math.PI + share * Math.PI;
  const shapes = [poly(arcPts(50, 72, 42, 42, Math.PI, TAU), false)];
  if (share > 0) {
    shapes.push(
      poly(arcPts(50, 72, 42, 42, Math.PI, end), false, {
        plain: true,
        stroke: "accent",
        unitWidth: 8,
      })
    );
  }
  shapes.push(line(50, 72, 50 + Math.cos(end) * 32, 72 + Math.sin(end) * 32));
  shapes.push(circle(50, 72, 2, { fill: "line", stroke: null }));
  return shapes;
};

/** Bands that get narrow. Each band is as wide as its number. */
const funnel: Art = ({ top, values }) => {
  const band = 88 / values.length;
  return values.map((value, i) => {
    const wide = Math.max(6, (value / top) * 88);
    const next = values[i + 1] ?? value * 0.7;
    const narrow = Math.max(4, (next / top) * 88);
    const y = 6 + i * band;
    return poly(
      [
        50 - wide / 2,
        y,
        50 + wide / 2,
        y,
        50 + narrow / 2,
        y + band - 2,
        50 - narrow / 2,
        y + band - 2,
      ],
      true,
      { fill: "accent", fillOpacity: value === top ? 0.6 : 0.2 }
    );
  });
};

const VENN_PLACES = [
  [37, 40],
  [63, 40],
  [50, 62],
] as const;

/** Circles that share some of their space. */
const venn: Art = ({ top, values }) =>
  values.slice(0, 3).map((value, i) => {
    const [x, y] = VENN_PLACES[i] ?? [50, 50];
    return circle(x, y, 14 + Math.sqrt(value / top) * 14, {
      fill: "accent",
      fillOpacity: 0.25,
    });
  });

/** Dots that go up to the right, with a line through them. */
const scatter: Art = ({ amount, seed }) => {
  const random = randomOf(seed);
  const total = clamp(amount * 6, 6, 160);
  const shapes: DrawShape[] = [];
  for (let i = 0; i < total; i += 1) {
    const x = 4 + random() * 92;
    const y = clamp(92 - x * 0.8 + (random() - 0.5) * 44, 4, 96);
    shapes.push(circle(x, y, 1.3, { fill: "line", stroke: null }));
  }
  shapes.push(line(4, 90, 96, 16, { stroke: "accent", widthScale: 2 }));
  return shapes;
};

const grid: Art = ({ amount }) => {
  const total = clamp(amount, 2, 30);
  const step = 100 / total;
  return Array.from({ length: total + 1 }, (_, i) => [
    line(i * step, 0, i * step, 100),
    line(0, i * step, 100, i * step),
  ]).flat();
};

/** Boxes seen from a corner, side by side. Some tops are filled. */
const cubes: Art = ({ amount, seed }) => {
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
const box: Art = () => [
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
const squares: Art = ({ amount, seed }) => {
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

const sunburst: Art = ({ amount }) => {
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

const spiral: Art = ({ amount }) => {
  const end = clamp(amount, 1, 16) * TAU;
  const pts = [50, 50];
  for (let angle = 0.2; angle <= end; angle += 0.15) {
    const r = (angle / end) * 46;
    pts.push(50 + Math.cos(angle) * r, 50 + Math.sin(angle) * r);
  }
  return [poly(pts, false)];
};

/** Wavy lines from edge to edge. */
const sine: Art = ({ amount }) => {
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

const zigzag: Art = ({ amount }) => {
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

const hatch: Art = ({ amount }) => {
  const total = clamp(amount * 2, 4, 60);
  const step = 200 / total;
  return Array.from({ length: total + 1 }, (_, i) =>
    line(i * step - 100, 100, i * step, 0)
  );
};

const cross: Art = ({ amount }) => {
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
const tiles: Art = ({ amount, seed }) => {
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
const pixels: Art = ({ amount, seed }) => {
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

const triangles: Art = ({ amount, seed }) => {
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
const halves: Art = ({ amount, seed }) => {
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

const cloud: Art = ({ count, seed, v }) => {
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
const barcode: Art = ({ amount, seed }) => {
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

const ARTS: Record<CardArtKind, Art> = {
  arcs,
  barcode,
  bars,
  box,
  circles,
  cloud,
  coil,
  columns,
  cross,
  cubes,
  donut,
  funnel,
  gauge,
  globe,
  grid,
  halves,
  hatch,
  line: lineChart,
  orbits,
  pixels,
  radar,
  rays,
  rings,
  scatter,
  sine,
  spiral,
  squares,
  stripes,
  sunburst,
  tiles,
  triangles,
  venn,
  waves,
  zigzag,
};

const SEPARATORS = /[\s,;]+/;

/** One of the card's drawings on its 100 by 100 square. */
export const cardArtShapes = (
  kind: CardArtKind,
  v: StudioValues,
  seed: number
): DrawShape[] => {
  const found = String(v.cardNumbers ?? "10, 20, 70")
    .split(SEPARATORS)
    .map((part) => Number.parseFloat(part))
    .filter((value) => Number.isFinite(value) && value >= 0);
  const values = found.length > 0 ? found : [10, 20, 70];
  const count = num(v.cardAmount, 5);
  return ARTS[kind]({
    amount: Math.round(count),
    count,
    seed,
    top: Math.max(...values, 1),
    v,
    values,
  });
};
