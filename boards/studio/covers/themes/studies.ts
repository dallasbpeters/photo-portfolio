/**
 * Geometric studies: one rule carried across a square or a whole cover. Pure
 * SVG path data with no imports from the app, so a pattern elsewhere in the
 * Studio can use the same drawings. Absolute M, L and Z only, and a ring is
 * two outlines run opposite ways, so it fills the same under either fill rule.
 */

type P = readonly [number, number];

const n = (v: number) => Math.round(v * 10) / 10;
const range = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => i);

const run = (points: readonly P[], close = true): string =>
  `${points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${n(x)} ${n(y)}`).join("")}${close ? "Z" : ""}`;

const block = (x: number, y: number, w: number, h: number): string =>
  run([
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);

/** How many steps make about `count` across the short side. */
const cellsFor = (w: number, h: number, count: number) => {
  const size = Math.min(w, h) / count;
  const across = Math.max(1, Math.round(w / size));
  const down = Math.max(1, Math.round(h / size));
  return { across, down, dx: w / across, dy: h / down };
};

export type Study = (w: number, h: number) => string;

/** Squares that grow from one corner to the other. */
const growing: Study = (w, h) => {
  const { across, down, dx, dy } = cellsFor(w, h, 12);
  return range(down)
    .flatMap((j) =>
      range(across).map((i) => {
        const t =
          (i / (across - 1 || 1) + (down - 1 - j) / (down - 1 || 1)) / 2;
        const s = Math.min(dx, dy) * (0.1 + 0.8 * t);
        return block(dx * (i + 0.5) - s / 2, dy * (j + 0.5) - s / 2, s, s);
      })
    )
    .join("");
};

/** Wedges out of one corner, as wide as the space between them. */
const fan: Study = (w, h) => {
  const lines = 22;
  // Even steps along the far two sides, so the wedges stay even too.
  const edge = (t: number): P => {
    const at = t * (w + h);
    return at <= h ? [w, h - at] : [w - (at - h), 0];
  };
  return range(lines)
    .map((i) =>
      run([[0, h], edge((i + 0.25) / lines), edge((i + 0.75) / lines)])
    )
    .join("");
};

const ring = (outer: readonly P[], inner: readonly P[]): string =>
  run(outer) + run([...inner].reverse());

const sided = (
  cx: number,
  cy: number,
  r: number,
  sides: number,
  turn: number
) =>
  range(sides).map((i): P => {
    const a = ((i + turn) / sides) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });

/** Six-sided rings, each thicker than the one inside it. */
const hexagons: Study = (w, h) => {
  const rings = 11;
  const r = Math.min(w / 1.74, h / 2);
  return range(rings)
    .map((i) => {
      const out = (r * (i + 1)) / rings;
      const thick = (r / rings) * (0.2 + (0.6 * i) / rings);
      return ring(
        sided(w / 2, h / 2, out, 6, 0.5),
        sided(w / 2, h / 2, Math.max(0.1, out - thick), 6, 0.5)
      );
    })
    .join("");
};

/** Stripes that start as hairlines and end nearly solid. */
const stripes: Study = (w, h) => {
  const lines = Math.max(8, Math.round((h / Math.min(w, h)) * 17));
  const gap = h / lines;
  return range(lines)
    .map((i) => {
      const t = gap * (0.07 + (0.83 * i) / (lines - 1));
      return block(0, gap * (i + 0.5) - t / 2, w, t);
    })
    .join("");
};

/** Spikes up from one edge, in a run of heights. */
const spikes: Study = (w, h) => {
  const lines = Math.max(8, Math.round((w / Math.min(w, h)) * 19));
  const gap = w / lines;
  return range(lines)
    .map((i) =>
      run([
        [gap * (i + 0.08), h],
        [gap * (i + 0.5), h * 0.82 * (1 - (i + 1) / lines)],
        [gap * (i + 0.92), h],
      ])
    )
    .join("");
};

/** Right angles inside right angles. */
const corners: Study = (w, h) => {
  const lines = 15;
  return range(lines)
    .map((i) => {
      const at = (k: number) => k / lines;
      const [x, y] = [w * at(i), h * (1 - at(i))];
      const thick = 0.52 / lines;
      return run([
        [x, 0],
        [x + w * thick, 0],
        [x + w * thick, y - h * thick],
        [w, y - h * thick],
        [w, y],
        [x, y],
      ]);
    })
    .join("");
};

/** Short dashes that turn as they go. */
const dashes: Study = (w, h) => {
  const { across, down, dx, dy } = cellsFor(w, h, 13);
  const long = Math.min(dx, dy) * 0.44;
  const thick = Math.min(dx, dy) * 0.11;
  return range(down)
    .flatMap((j) =>
      range(across).map((i) => {
        const a = ((i / across + j / down) / 2) * Math.PI;
        const [cx, cy] = [dx * (i + 0.5), dy * (j + 0.5)];
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const at = (u: number, v: number): P => [
          cx + u * c - v * s,
          cy + u * s + v * c,
        ];
        return run([
          at(-long, -thick),
          at(long, -thick),
          at(long, thick),
          at(-long, thick),
        ]);
      })
    )
    .join("");
};

/** Upright bands pushed aside as they come down. */
const warped: Study = (w, h) => {
  const lines = Math.max(10, Math.round((w / Math.min(w, h)) * 17));
  const steps = 26;
  const gap = w / lines;
  const push = (x: number, t: number) =>
    Math.sin(t * Math.PI * 2 + (x / w) * 1.6) *
    gap *
    2.3 *
    Math.sin((x / w) * Math.PI);
  return range(lines)
    .map((i) => {
      const edge = (x: number) =>
        range(steps + 1).map((k): P => {
          const t = k / steps;
          return [x + push(x, t), h * t];
        });
      const left = edge(gap * (i + 0.25));
      const right = edge(gap * (i + 0.75));
      return run([...left, ...right.reverse()]);
    })
    .join("");
};

/** Squares inside squares, each turned a little further. */
const turning: Study = (w, h) => {
  const rings = 12;
  const r = Math.min(w, h) / 2;
  return range(rings)
    .map((i) => {
      const size = r * 0.99 * 0.86 ** i;
      const turn = 0.5 + i * 0.07;
      return ring(
        sided(w / 2, h / 2, size, 4, turn),
        sided(w / 2, h / 2, size * 0.93, 4, turn)
      );
    })
    .join("");
};

export const STUDIES: readonly { draw: Study; id: string; name: string }[] = [
  { draw: growing, id: "growing", name: "Growing squares" },
  { draw: fan, id: "fan", name: "Fan" },
  { draw: hexagons, id: "hexagons", name: "Hexagons" },
  { draw: corners, id: "corners", name: "Corners" },
  { draw: warped, id: "warped", name: "Warped lines" },
  { draw: stripes, id: "stripes", name: "Stripes" },
  { draw: dashes, id: "dashes", name: "Turning dashes" },
  { draw: spikes, id: "spikes", name: "Spikes" },
  { draw: turning, id: "turning", name: "Turning squares" },
];

/** Even chance, the same for the same seed. */
export const dealer = (seed: number): (() => number) => {
  let a = (seed + 1) * 0x6d_2b_79_f5;
  return () => {
    a = (a + 0x6d_2b_79_f5) % 0x1_00_00_00_00;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

/** Bands of cells that step up and down along a grid: one path to a band. */
export const stepGrid = (
  w: number,
  h: number,
  { bands, cell, seed }: { bands: number; cell: number; seed: number }
): { bands: string[]; lines: string } => {
  const random = dealer(seed);
  const across = Math.max(4, Math.round(w / cell));
  const down = Math.max(4, Math.round(h / cell));
  const [dx, dy] = [w / across, h / down];
  // Where each band starts, in cells from the top: a run of steps that climbs
  // or falls the whole way across, so no band closes into a mound.
  const far = Math.max(1, Math.floor(down / bands / 1.5));
  const edges = range(bands - 1).map((b) => {
    const home = Math.round((down * (b + 1)) / bands);
    const way = (b + Math.floor(seed)) % 2 ? 1 : -1;
    let notch = 0;
    return range(across).map((i) => {
      if (random() < 0.45) {
        notch = random() < 0.5 ? 1 : 0;
      }
      const climb = Math.round((i / (across - 1) - 0.5) * 2 * far);
      return Math.min(down - 1, Math.max(1, home + way * climb + notch));
    });
  });
  const column = (b: number, i: number): [number, number] => [
    b === 0 ? 0 : (edges[b - 1]?.[i] ?? 0),
    b === bands - 1 ? down : (edges[b]?.[i] ?? down),
  ];
  return {
    bands: range(bands).map((b) =>
      range(across)
        .map((i) => {
          const [from, to] = column(b, i);
          return to > from
            ? block(dx * i, dy * from, dx, dy * (to - from))
            : "";
        })
        .join("")
    ),
    lines: [
      ...range(across - 1).map((i) =>
        run(
          [
            [dx * (i + 1), 0],
            [dx * (i + 1), h],
          ],
          false
        )
      ),
      ...range(down - 1).map((j) =>
        run(
          [
            [0, dy * (j + 1)],
            [w, dy * (j + 1)],
          ],
          false
        )
      ),
    ].join(""),
  };
};

/** The part of a convex shape above a line across a strip. */
const above = (shape: readonly P[], line: (x: number) => number): P[] => {
  const out: P[] = [];
  for (const [i, a] of shape.entries()) {
    const b = shape[(i + 1) % shape.length] as P;
    const [da, db] = [line(a[0]) - a[1], line(b[0]) - b[1]];
    if (da >= 0) {
      out.push(a);
    }
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
};

export interface BlockField {
  /** The outlines of everything that shows. */
  edges: string;
  /** The left sides, right sides and tops, one path for each kind. */
  left: string[];
  right: string[];
  top: string[];
}

/**
 * A field of blocks seen from above, each as tall as `rise` says. Only what
 * shows is drawn, so all the blocks of one kind are one path and no block has
 * to be a layer of its own.
 *
 * Every block fills two upright strips of the picture. In a strip, the blocks
 * in front hide whatever is under the top edge of each, and that edge is one
 * straight line, so hiding is cutting a face along a few lines.
 */
export const blockField = (
  w: number,
  h: number,
  {
    cell,
    kinds,
    kind,
    rise,
  }: {
    cell: number;
    kind: (i: number, j: number) => number;
    kinds: number;
    rise: (i: number, j: number) => number;
  }
): BlockField => {
  const half = cell * 0.866;
  const reach = Math.ceil((w / half + h / (cell / 2)) / 2) + 6;
  const out: BlockField = {
    edges: "",
    left: range(kinds).map(() => ""),
    right: range(kinds).map(() => ""),
    top: range(kinds).map(() => ""),
  };
  const size = (i: number, j: number) => Math.max(0.05, rise(i, j)) * cell;
  const backOf = (i: number, j: number): P => [
    w / 2 + (i - j) * half,
    (i + j) * (cell / 2) - h * 0.05,
  ];
  const inFront = 9;
  /** The top edges of the blocks in front, in the strip left or right of x. */
  const covers = (i: number, j: number, side: "left" | "right") =>
    range(inFront).flatMap((k) => {
      const list: ((x: number) => number)[] = [];
      const edge = (a: number, b: number, up: -1 | 1) => {
        const [x, y] = backOf(a, b);
        const top = y - size(a, b);
        list.push((at) => top + up * (at - x) * (cell / 2 / half));
      };
      // The same strip, seen on the blocks straight in front and beside them.
      if (side === "left") {
        edge(i + k + 1, j + k + 1, -1);
        edge(i + k, j + k + 1, 1);
      } else {
        edge(i + k + 1, j + k + 1, 1);
        edge(i + k + 1, j + k, -1);
      }
      return list;
    });
  const clip = (shape: P[], lines: ((x: number) => number)[]) =>
    lines.reduce<P[]>(
      (left, line) => (left.length ? above(left, line) : left),
      shape
    );
  const seen = (shape: readonly P[]) =>
    shape.length > 2 &&
    shape.some(([x]) => x > 0) &&
    shape.some(([x]) => x < w) &&
    shape.some(([, y]) => y > 0) &&
    shape.some(([, y]) => y < h);
  /** Cut to the picture, so a field is exactly as large as its box. */
  const held = (shape: readonly P[]): P[] => {
    const turned = (list: readonly P[]) => list.map(([x, y]): P => [y, x]);
    const flipped = (list: readonly P[], size: number) =>
      list.map(([x, y]): P => [x, size - y]);
    const upright = flipped(
      above(
        flipped(
          above(shape, () => h),
          h
        ),
        () => h
      ),
      h
    );
    return turned(
      flipped(
        above(
          flipped(
            above(turned(upright), () => w),
            w
          ),
          () => w
        ),
        w
      )
    );
  };
  /** An edge that lies along the picture's own is not one of a block's. */
  const onRim = (a: P, b: P): boolean =>
    [0, w].some((x) => Math.abs(a[0] - x) + Math.abs(b[0] - x) < 0.2) ||
    [0, h].some((y) => Math.abs(a[1] - y) + Math.abs(b[1] - y) < 0.2);
  const outline = (shape: readonly P[], middle: number) =>
    shape
      .map((a, i) => [a, shape[(i + 1) % shape.length] as P] as const)
      // A top is cut in two to be hidden; the cut isn't an edge.
      .filter(
        ([a, b]) =>
          !(Math.abs(a[0] - middle) < 0.2 && Math.abs(b[0] - middle) < 0.2)
      )
      .filter(([a, b]) => !onRim(a, b))
      .map((pair) => run(pair, false))
      .join("");
  for (const i of range(reach * 2)) {
    for (const j of range(reach * 2)) {
      const [a, b] = [i - reach / 2, j - reach / 2].map(Math.round) as [
        number,
        number,
      ];
      const [x, y] = backOf(a, b);
      const tall = size(a, b);
      if (x < -half || x > w + half || y - tall > h || y + cell < 0) {
        continue;
      }
      const top = y - tall;
      const [frontLeft, frontRight] = [
        covers(a, b, "left"),
        covers(a, b, "right"),
      ];
      const halfTop = (way: -1 | 1): P[] => [
        [x, top],
        [x + way * half, top + cell / 2],
        [x, top + cell],
      ];
      const face = (way: -1 | 1): P[] => [
        [x + way * half, top + cell / 2],
        [x, top + cell],
        [x, y + cell],
        [x + way * half, y + cell / 2],
      ];
      const which = Math.min(kinds - 1, Math.max(0, kind(a, b)));
      const put = (into: string[], shape: P[], middle: number) => {
        const part = seen(shape) ? held(shape) : [];
        if (part.length > 2) {
          into[which] += run(part);
          out.edges += outline(part, middle);
        }
      };
      put(out.top, clip(halfTop(-1), frontLeft), x);
      put(out.top, clip(halfTop(1), frontRight), x);
      put(out.left, clip(face(-1), frontLeft), Number.NaN);
      put(out.right, clip(face(1), frontRight), Number.NaN);
    }
  }
  return out;
};
