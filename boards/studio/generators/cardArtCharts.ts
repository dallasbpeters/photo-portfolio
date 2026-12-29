import type { DrawShape } from "./brandDrawingShapes";
import {
  type Art,
  arcPts,
  circle,
  clamp,
  line,
  oval,
  poly,
  randomOf,
  rect,
  TAU,
} from "./cardArtPrimitives";

/**
 * The Data Card's drawings from Rings to Scatter (brandDrawingCardArt.ts):
 * circles, bars and the charts that read its Numbers.
 */

/** Circles that share their lowest point. The biggest number is the biggest. */
export const rings: Art = ({ top, values }) =>
  [...values]
    .sort((a, b) => b - a)
    .map((value) => {
      const r = Math.max(4, (Math.sqrt(value / top) * 96) / 2);
      return circle(50, 98 - r, r);
    });

export const globe: Art = ({ amount }) => {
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
export const circles: Art = ({ amount, values }) => {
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

export const orbits: Art = ({ amount, seed }) => {
  const random = randomOf(seed);
  return Array.from({ length: clamp(amount, 2, 12) }, () => {
    const r = 14 + random() * 34;
    return circle(10 + random() * 80, 10 + random() * 80, r);
  });
};

/** Curves around the lower left corner, each with one dot on it. */
export const arcs: Art = ({ amount, seed }) => {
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
export const coil: Art = ({ amount }) => {
  const total = clamp(amount, 2, 16);
  const step = 80 / (total - 1);
  return Array.from({ length: total }, (_, i) =>
    oval(50, 10 + i * step, 32, Math.min(7, step * 0.45))
  );
};

/** Round posts. A taller post is a bigger number. */
export const columns: Art = ({ top, values }) => {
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

export const bars: Art = ({ top, values }) => {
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
export const rays: Art = ({ top, values }) => {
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
export const stripes: Art = ({ amount }) => {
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
export const waves: Art = ({ amount }) => {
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
export const donut: Art = ({ values }) => {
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
export const lineChart: Art = ({ top, values }) => {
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
export const radar: Art = ({ top, values }) => {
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
export const gauge: Art = ({ values }) => {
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
export const funnel: Art = ({ top, values }) => {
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
export const venn: Art = ({ top, values }) =>
  values.slice(0, 3).map((value, i) => {
    const [x, y] = VENN_PLACES[i] ?? [50, 50];
    return circle(x, y, 14 + Math.sqrt(value / top) * 14, {
      fill: "accent",
      fillOpacity: 0.25,
    });
  });

/** Dots that go up to the right, with a line through them. */
export const scatter: Art = ({ amount, seed }) => {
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
