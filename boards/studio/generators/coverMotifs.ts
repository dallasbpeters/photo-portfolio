import { r2 } from "../rng";

/**
 * The drawings a Cover Pattern is made of. Each fills a 100 by 100 tile with
 * flat shapes: `main` is its color, `ground` what shows through it, and
 * `accent` the one part that stands out.
 */

export interface MotifColors {
  accent: string;
  ground: string;
  main: string;
}

type Motif = (colors: MotifColors, random: () => number) => string;

const dot = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r}" fill="${fill}"/>`;

const box = (
  [x, y, w, h]: readonly [number, number, number, number],
  fill: string,
  round = 0
) =>
  `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}"${round ? ` rx="${round}"` : ""} fill="${fill}"/>`;

const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;

/** Lines of writing, as bars: where each starts, and how long it is. */
const writing = (
  lines: readonly (readonly [number, number, number])[],
  fill: string
): string => lines.map(([x, y, w]) => box([x, y, w, 4.5], fill)).join("");

/** What a document is made of: pages, tables, lists and comments. */
const PAGES: Record<string, Motif> = {
  article: ({ accent, ground, main }) =>
    box([2, 2, 96, 96], main) +
    box([12, 12, 76, 9], ground) +
    box([12, 30, 34, 30], accent) +
    writing(
      [
        [12, 68, 34],
        [12, 77, 34],
        [12, 86, 22],
        [54, 30, 34],
        [54, 39, 34],
        [54, 48, 28],
        [54, 57, 34],
        [54, 68, 34],
        [54, 77, 34],
        [54, 86, 18],
      ],
      ground
    ),
  binder: ({ accent, ground, main }) =>
    box([10, 2, 80, 96], main) +
    box([10, 2, 16, 96], accent) +
    box([38, 18, 40, 26], ground) +
    box([44, 26, 28, 4], main) +
    box([44, 34, 18, 4], main),
  checklist: ({ accent, ground, main }, random) => {
    const done = Math.floor(random() * 4);
    return (
      box([6, 2, 88, 96], main) +
      [0, 1, 2, 3]
        .map(
          (i) =>
            box([16, 13 + i * 20, 13, 13], i === done ? accent : ground) +
            box([38, 17 + i * 20, 32 + random() * 14, 5], ground)
        )
        .join("")
    );
  },
  comment: ({ accent, ground, main }) =>
    path("M3 8H97V72H50L28 94V72H3Z", main) +
    writing(
      [
        [16, 23, 68],
        [16, 36, 56],
      ],
      ground
    ) +
    box([16, 50, 34, 8], accent),
  folder: ({ accent, ground, main }) =>
    path("M2 12H40L50 24H98V92H2Z", main) +
    box([12, 34, 76, 4], ground) +
    box([12, 70, 30, 10], accent),
  link: ({ accent, ground, main }) =>
    box([2, 2, 58, 60], main) +
    writing(
      [
        [11, 13, 38],
        [11, 24, 30],
        [11, 46, 38],
      ],
      ground
    ) +
    box([11, 33, 38, 8], accent) +
    box([36, 50, 64, 50], ground) +
    box([40, 54, 58, 44], main) +
    box([40, 54, 58, 10], ground) +
    box([40, 54, 58, 7], main) +
    [0, 1, 2, 3, 4, 5]
      .map((i) =>
        box(
          [45 + (i % 3) * 18, 70 + Math.floor(i / 3) * 14, 12, 8],
          i === 4 ? accent : ground
        )
      )
      .join(""),
  page: ({ accent, ground, main }) =>
    path("M12 2H64L88 26V98H12Z", main) +
    path("M64 2V26H88Z", accent) +
    box([22, 18, 30, 8], ground) +
    writing(
      [
        [22, 40, 56],
        [22, 51, 56],
        [22, 62, 40],
        [22, 73, 56],
        [22, 84, 28],
      ],
      ground
    ),
  sheets: ({ accent, ground, main }) =>
    box([32, 2, 64, 72], main) +
    box([15, 11, 67, 78], ground) +
    box([18, 14, 64, 72], main) +
    box([1, 23, 67, 77], ground) +
    box([4, 26, 64, 72], main) +
    box([13, 36, 30, 8], accent) +
    writing(
      [
        [13, 54, 46],
        [13, 65, 46],
        [13, 76, 32],
        [13, 87, 46],
      ],
      ground
    ),
  table: ({ accent, ground, main }, random) => {
    const lit = Math.floor(random() * 12);
    const cells = Array.from({ length: 12 }, (_, i) =>
      box(
        [7 + (i % 3) * 30, 28 + Math.floor(i / 3) * 17, 26, 13],
        i === lit ? accent : ground
      )
    );
    return (
      box([2, 2, 96, 96], main) + box([7, 7, 86, 13], ground) + cells.join("")
    );
  },
};

/** Shapes that belong to no trade, for any brand. */
const PLAIN: Record<string, Motif> = {
  arch: ({ accent, main }) =>
    path("M0 100V50a50 50 0 0 1 100 0V100Z", main) +
    path("M28 100V56a22 22 0 0 1 44 0V100Z", accent),
  bars: ({ accent, ground, main }) =>
    box([0, 0, 100, 100], main) +
    box([14, 52, 16, 34], ground) +
    box([42, 34, 16, 52], ground) +
    box([70, 14, 16, 72], accent),
  half: ({ accent, main }) =>
    path("M0 0H50a50 50 0 0 1 0 100H0Z", main) + dot(50, 50, 18, accent),
  petals: ({ accent, main }) =>
    path(
      "M50 50A50 50 0 0 1 0 0A50 50 0 0 1 50 50ZM50 50A50 50 0 0 1 100 0A50 50 0 0 1 50 50ZM50 50A50 50 0 0 1 100 100A50 50 0 0 1 50 50ZM50 50A50 50 0 0 1 0 100A50 50 0 0 1 50 50Z",
      main
    ) + dot(50, 50, 12, accent),
  quarter: ({ accent, main }) =>
    path("M0 0H100A100 100 0 0 1 0 100Z", main) +
    path("M0 0H46A46 46 0 0 1 0 46Z", accent),
  rings: ({ ground, main }) =>
    [48, 38, 28, 18, 8]
      .map((r, i) => dot(50, 50, r, i % 2 === 0 ? main : ground))
      .join(""),
  steps: ({ ground, main }) =>
    box([0, 0, 100, 100], main) +
    path("M0 14H20V32H40V50H60V68H80V86H100V100H0Z", ground),
};

/** Drawings that may be turned a quarter at a time and still read. */
export const TURNS: ReadonlySet<string> = new Set([
  "arch",
  "half",
  "quarter",
  "steps",
]);

export const motifsFor = (set: "pages" | "shapes"): Record<string, Motif> =>
  set === "pages" ? PAGES : PLAIN;
