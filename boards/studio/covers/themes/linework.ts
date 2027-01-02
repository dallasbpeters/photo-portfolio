/**
 * Drawings made of even lines, as SVG paths for a box of any size. Flat, one
 * color, and only absolute M, L, C and Z, which is what a vector layer on the
 * board takes (drawing.ts), so each stays a shape that can be recolored.
 */

export interface Linework {
  /** Filled in the line color. */
  fill?: string;
  /** Filled in the second color: the one thing that stands out. */
  pop?: string;
  /** Stroked. */
  stroke?: string;
  /** The stroke's width, as a share of the usual. */
  weight?: number;
}

export type Draw = (w: number, h: number) => Linework;

export type Point = readonly [number, number];

const n = (v: number) => Math.round(v * 10) / 10;
const range = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => i);

export const run = (points: readonly Point[], close = false): string =>
  `${points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${n(x)} ${n(y)}`).join("")}${close ? "Z" : ""}`;

export const block = (x: number, y: number, w: number, h: number): string =>
  run(
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ],
    true
  );

/** Many lines drawn in to a narrow few: a lot of evidence, one answer. */
const funnel: Draw = (w, h) => {
  const lines = 30;
  return {
    stroke: range(lines)
      .map((i) => {
        const t = i / (lines - 1);
        const end = h * (0.5 + (t - 0.5) * 0.2);
        return `M0 ${n(h * t)}C${n(w * 0.42)} ${n(h * t)} ${n(w * 0.4)} ${n(end)} ${n(w * 0.7)} ${n(end)}L${n(w)} ${n(end)}`;
      })
      .join(""),
  };
};

/** Two sets of frames, one over the other: people working on one thing. */
const frames: Draw = (w, h) => {
  const s = Math.min(h, w * 0.66);
  const count = 12;
  const shift = Math.min(w - s, s * 0.52) / 2;
  return {
    stroke: [
      [w / 2 - shift, h / 2],
      [w / 2 + shift, h / 2],
    ]
      .flatMap(([cx = 0, cy = 0]) =>
        range(count).map((i) => {
          const side = (s * (i + 1)) / count;
          return block(cx - side / 2, cy - side / 2, side, side);
        })
      )
      .join(""),
  };
};

/** Lines folded back and forth. */
const folds: Draw = (w, h) => {
  const lines = 26;
  const panels = 6;
  const lean = h * 0.14;
  return {
    stroke: range(lines)
      .map((j) => {
        const y = lean / 2 + ((h - lean) * j) / (lines - 1);
        return run(
          range(panels + 1).map((k) => [
            (w * k) / panels,
            y + (k % 2 ? lean / 2 : -lean / 2),
          ])
        );
      })
      .join(""),
  };
};

/** Level lines that rise over one place: a result standing out. */
const hill: Draw = (w, h) => {
  const lines = 24;
  const steps = 22;
  const top = h * 0.42;
  return {
    stroke: range(lines)
      .map((j) => {
        const t = j / (lines - 1);
        const base = top + (h - top) * t;
        const lift = top * (1 - t * 0.55);
        const at = 0.6 - t * 0.16;
        return run(
          range(steps + 1).map((k) => {
            const x = k / steps;
            return [x * w, base - lift * Math.exp(-(((x - at) / 0.13) ** 2))];
          })
        );
      })
      .join(""),
  };
};

/** Stairs inside stairs: one stage at a time. */
const stairs: Draw = (w, h) => {
  const lines = 15;
  const steps = 5;
  return {
    stroke: range(lines)
      .map((i) => {
        const t = i / lines;
        const [x0, y0] = [w * t * 0.5, h * (1 - t * 0.5)];
        const [x1, y1] = [w * (0.5 + t * 0.5), h * (0.5 - t * 0.5)];
        const points: Point[] = [[x0, h]];
        for (const k of range(steps)) {
          const x = x0 + ((x1 - x0) * k) / steps;
          const y = y0 + ((y1 - y0) * (k + 1)) / steps;
          points.push([x, y], [x + (x1 - x0) / steps, y]);
        }
        points.push([w, y1]);
        return run(points);
      })
      .join(""),
  };
};

/** Lines that change direction along a diagonal. */
const turn: Draw = (w, h) => {
  const gap = h / 24;
  const down = range(Math.ceil(w / gap));
  return {
    stroke: [
      ...range(25).map((j) =>
        run([
          [0, j * gap],
          [w * (1 - j / 24), j * gap],
        ])
      ),
      ...down.map((i) => {
        const x = w - i * gap;
        return run([
          [x, h],
          [x, h * (1 - x / w)],
        ]);
      }),
    ].join(""),
  };
};

/** Lines from one point down to level ground: finding the way in. */
const reach: Draw = (w, h) => {
  const spokes = 34;
  const levels = 9;
  const foot = h * 0.7;
  return {
    stroke: [
      ...range(spokes + 1).map((i) =>
        run([
          [w * 0.68, 0],
          [(w * i) / spokes, foot],
        ])
      ),
      ...range(levels).map((j) => {
        const y = foot + ((h - foot) * j) / (levels - 1);
        return run([
          [0, y],
          [w, y],
        ]);
      }),
    ].join(""),
  };
};

/** Two bundles of waves crossing. */
const weave: Draw = (w, h) => {
  const lines = 12;
  const steps = 28;
  const bundle = (way: number) =>
    range(lines).map((i) =>
      run(
        range(steps + 1).map((k) => {
          const x = k / steps;
          const swing = Math.sin(x * Math.PI * 2 + (i / lines) * 0.9) * way;
          return [x * w, h * (0.5 + swing * (0.16 + (i / lines) * 0.33))];
        })
      )
    );
  return { stroke: [...bundle(1), ...bundle(-1)].join("") };
};

/** One line, drawn in a square and set in the middle of any box. */
const oneLine =
  (points: readonly Point[]): Draw =>
  (w, h) => {
    const s = Math.min(w, h) * 0.9;
    const [x, y] = [(w - s) / 2, (h - s) / 2];
    return {
      stroke: run(points.map(([px, py]) => [x + px * s, y + py * s])),
      weight: 3,
    };
  };

/** A boat, without lifting the pen. */
const sail = oneLine([
  [0, 0.84],
  [0.16, 0.84],
  [0.04, 0.66],
  [0.48, 0.66],
  [0.48, 0.06],
  [0.9, 0.58],
  [0.48, 0.58],
  [0.48, 0.66],
  [0.96, 0.66],
  [0.82, 0.84],
  [1, 0.84],
]);

/** A kite and its tail, without lifting the pen. */
const kite = oneLine([
  [0.5, 0.7],
  [0.16, 0.32],
  [0.5, 0],
  [0.84, 0.32],
  [0.5, 0.7],
  [0.5, 0],
  [0.5, 0.7],
  [0.66, 0.78],
  [0.42, 0.86],
  [0.62, 0.94],
  [0.5, 1],
]);

/** A bird taking off, without lifting the pen. */
const wing = oneLine([
  [0, 0.5],
  [0.12, 0.4],
  [0.34, 0.62],
  [0.46, 0.06],
  [0.6, 0.56],
  [0.94, 0.14],
  [0.72, 0.66],
  [1, 0.72],
  [0.5, 0.86],
  [0.34, 0.62],
  [0.6, 0.56],
]);

/** One line that finds its way down and out: signing off. */
const route: Draw = (w, h) => {
  const [x0, x1] = [w * 0.16, w * 0.84];
  const rows = [0.2, 0.36, 0.52, 0.68];
  const points: Point[] = [[0, h * 0.2]];
  for (const [i, at] of rows.entries()) {
    const side = i % 2 ? x0 : x1;
    points.push([side, h * at], [side, h * (rows[i + 1] ?? 0.84)]);
  }
  const last = points.at(-1) ?? [0, 0];
  const s = Math.min(w, h) * 0.085;
  return {
    pop: block(last[0] - s / 2, last[1] - s / 2, s, s),
    stroke: run(points),
    weight: 2.4,
  };
};

/** Lines that step over from one lane to the next: handing work on. */
const lanes: Draw = (w, h) => {
  const lines = 5;
  const gap = h * 0.055;
  const soft = w * 0.12;
  return {
    stroke: range(lines)
      .map((i) => {
        const [y0, y1] = [h * 0.26 + i * gap, h * 0.6 + i * gap];
        const x = w * 0.5 - (i - lines / 2) * gap * 0.4;
        return `M0 ${n(y0)}L${n(x - soft)} ${n(y0)}C${n(x)} ${n(y0)} ${n(x)} ${n(y1)} ${n(x + soft)} ${n(y1)}L${n(w)} ${n(y1)}`;
      })
      .join(""),
    weight: 2.4,
  };
};

/** Rows of small squares, one of them filled: choosing. */
const choice: Draw = (w, h) => {
  const across = 5;
  const gap = Math.min(w / (across + 0.2), h / 3.4);
  const down = Math.max(3, Math.min(5, Math.floor((h * 0.94) / gap)));
  const s = gap * 0.56;
  const [left, top] = [(w - gap * across) / 2, (h - gap * down) / 2];
  const cell = (i: number, j: number): string =>
    block(left + gap * (i + 0.5) - s / 2, top + gap * (j + 0.5) - s / 2, s, s);
  const picked = { i: 3, j: 1 };
  return {
    pop: cell(picked.i, picked.j),
    stroke: range(down)
      .flatMap((j) =>
        range(across)
          .filter((i) => !(i === picked.i && j === picked.j))
          .map((i) => cell(i, j))
      )
      .join(""),
    weight: 2.4,
  };
};

/** Right angles out from a corner: following one thing back. */
const corner: Draw = (w, h) => {
  const count = 7;
  return {
    stroke: range(count)
      .map((i) => {
        const t = (i + 0.5) / count;
        return run([
          [0, h * (1 - t)],
          [w * t, h * (1 - t)],
          [w * t, h],
        ]);
      })
      .join(""),
    weight: 2.4,
  };
};

/** Fine, for a drawing that is looked at. */
export const FINE: readonly Draw[] = [
  funnel,
  frames,
  folds,
  hill,
  stairs,
  reach,
  weave,
  turn,
];

/** A few lines, for a drawing that is read at a glance. */
export const PLAIN: readonly Draw[] = [
  sail,
  kite,
  wing,
  choice,
  route,
  lanes,
  corner,
];
