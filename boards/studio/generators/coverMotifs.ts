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

/** From the lab bench: dishes, slides, plates, molecules. */
const RESEARCH: Record<string, Motif> = {
  capsule: ({ accent, main }) =>
    `<g transform="rotate(45 50 50)">${box([-4, 28, 108, 44], main, 22)}${path("M50 28H82a22 22 0 0 1 0 44H50Z", accent)}</g>`,
  cell: ({ accent, ground, main }) =>
    path("M50 3C80 3 97 22 96 50S78 97 49 97 4 78 4 49 20 3 50 3Z", main) +
    dot(61, 40, 17, accent) +
    dot(30, 34, 5, ground) +
    dot(27, 58, 8, ground) +
    dot(48, 74, 6, ground) +
    dot(70, 72, 4, ground) +
    dot(44, 20, 4, ground),
  dish: ({ accent, ground, main }) =>
    dot(50, 50, 48, main) +
    dot(50, 50, 39, ground) +
    dot(50, 50, 34, main) +
    dot(38, 40, 8, ground) +
    dot(60, 36, 5, ground) +
    dot(63, 60, 10, accent) +
    dot(38, 64, 5, ground),
  flask: ({ accent, ground, main }) =>
    path("M36 4H64V34L92 88Q95 97 85 97H15Q5 97 8 88L36 34Z", main) +
    path("M28 66H72L83 88H17Z", accent) +
    dot(46, 55, 4, ground) +
    dot(56, 46, 3, ground),
  helix: ({ accent, ground, main }) => {
    const rungs = Array.from({ length: 7 }, (_, i) => {
      const y = 10 + i * 13.4;
      const reach = Math.cos(i * 0.9) * 34;
      const half = Math.abs(reach);
      return (
        box([50 - half, y - 1.5, half * 2, 3], ground) +
        dot(50 - reach, y, 6, ground) +
        dot(50 + reach, y, 6, accent)
      );
    });
    return box([0, 0, 100, 100], main) + rungs.join("");
  },
  molecule: ({ accent, ground, main }) =>
    path("M50 6 88 28V72L50 94 12 72V28Z", main) +
    path("M50 26 71 38V62L50 74 29 62V38Z", ground) +
    dot(50, 50, 9, accent),
  plate: ({ accent, ground, main }, random) => {
    const lit = Math.floor(random() * 16);
    const wells = Array.from({ length: 16 }, (_, i) =>
      dot(
        17 + 22 * (i % 4),
        17 + 22 * Math.floor(i / 4),
        7.5,
        i === lit ? accent : ground
      )
    );
    return box([2, 2, 96, 96], main) + wells.join("");
  },
  slide: ({ accent, ground, main }) =>
    box([18, 2, 64, 96], main) +
    box([26, 10, 48, 48], ground) +
    dot(50, 34, 15, accent) +
    box([26, 68, 48, 5], ground) +
    box([26, 79, 30, 5], ground),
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

export const motifsFor = (set: unknown): Record<string, Motif> => {
  if (set === "research") {
    return RESEARCH;
  }
  return set === "plain" ? PLAIN : { ...RESEARCH, ...PLAIN };
};
