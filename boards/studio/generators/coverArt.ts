import { esc, r2, svgDoc } from "../rng";
import type { Inks } from "./coverInks";

/** What the drawings of a Cover Pattern share: where they go, and flat shapes. */

export interface Sheet {
  h: number;
  inks: Inks;
  random: () => number;
  /** 1 as drawn; 2 is twice as large. */
  scale: number;
  w: number;
}

export type Art = (sheet: Sheet) => string;

type Point = readonly [number, number];

export const block = (
  [x, y, w, h]: readonly [number, number, number, number],
  fill: string
): string =>
  `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="${esc(fill)}"/>`;

export const shape = (points: readonly Point[], fill: string): string =>
  `<path d="M${points.map(([x, y]) => `${r2(x)} ${r2(y)}`).join("L")}Z" fill="${esc(fill)}"/>`;

/** One path of straight lines, all in one weight. */
export const rules = (
  lines: readonly (readonly [Point, Point])[],
  color: string,
  weight: number
): string =>
  lines.length > 0
    ? `<path d="${lines
        .map(
          ([[x1, y1], [x2, y2]]) => `M${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}`
        )
        .join(
          ""
        )}" fill="none" stroke="${esc(color)}" stroke-width="${r2(weight)}"/>`
    : "";

export const onGround = ({ h, inks, w }: Sheet, body: string): string =>
  svgDoc(w, h, block([0, 0, w, h], inks.ground) + body);

export const pickOf = <T>(list: readonly T[], random: () => number): T =>
  list[Math.floor(random() * list.length)] as T;

/** Seen from above at an angle: how far a step goes across and down. */
export const ACROSS = Math.cos(Math.PI / 6);
export const DOWN = 0.5;

/** A flat thing on the ground seen that way: `u` runs right, `v` left. */
export interface Slab {
  /** How far up its top is. */
  rise: number;
  u: number;
  v: number;
  /** Its back corner on the ground. */
  x: number;
  y: number;
}

const cornersOf = ({ rise, u, v, x, y }: Slab) => {
  const top = y - rise;
  return {
    front: [x + ACROSS * (u - v), top + DOWN * (u + v)] as const,
    left: [x - ACROSS * v, top + DOWN * v] as const,
    right: [x + ACROSS * u, top + DOWN * u] as const,
  };
};

const below = ([x, y]: Point, by: number): Point => [x, y + by];

/** The two sides of a slab that can be seen. */
export const sidesOf = (slab: Slab, left: string, right: string): string => {
  const at = cornersOf(slab);
  return (
    shape(
      [
        at.left,
        at.front,
        below(at.front, slab.rise),
        below(at.left, slab.rise),
      ],
      left
    ) +
    shape(
      [
        at.right,
        at.front,
        below(at.front, slab.rise),
        below(at.right, slab.rise),
      ],
      right
    )
  );
};

/** Lines round the two sides, one under each sheet of a stack. */
export const layersOf = (slab: Slab, count: number) => {
  const at = cornersOf(slab);
  const steps = Array.from(
    { length: count - 1 },
    (_, i) => ((i + 1) * slab.rise) / count
  );
  return {
    left: steps.map((by) => [below(at.left, by), below(at.front, by)] as const),
    right: steps.map(
      (by) => [below(at.front, by), below(at.right, by)] as const
    ),
  };
};

/** Lays a drawing of 100 by 100 on a slab's top. */
export const onTop = ({ rise, u, v, x, y }: Slab, art: string): string => {
  const at = (n: number) => Math.round(n * 1e4) / 1e4;
  return `<g transform="matrix(${at((ACROSS * u) / 100)} ${at((DOWN * u) / 100)} ${at((-ACROSS * v) / 100)} ${at((DOWN * v) / 100)} ${r2(x)} ${r2(y - rise)})">${art}</g>`;
};

export interface Place {
  x: number;
  y: number;
}

/**
 * Places for things of `u` by `v` in even rows over the whole picture, the
 * ones behind first. `tallest` keeps those below the edge that still show.
 */
export const placesFor = (
  { h, w }: Pick<Sheet, "h" | "w">,
  { tallest, u, v }: { tallest: number; u: number; v: number }
): Place[] => {
  const reach = Math.ceil((w + h + tallest) / Math.min(u, v)) + 2;
  const steps = Array.from({ length: reach * 2 + 1 }, (_, i) => i - reach);
  return steps
    .flatMap((i) =>
      steps.map((j) => ({
        x: w / 2 + ACROSS * (i * u - j * v),
        y: h / 2 + DOWN * (i * u + j * v),
      }))
    )
    .filter(
      ({ x, y }) =>
        x > -ACROSS * u &&
        x < w + ACROSS * v &&
        y > -DOWN * (u + v) &&
        y < h + tallest
    )
    .sort((a, b) => a.y - b.y || a.x - b.x);
};

/** One of the places near the middle, for the thing that stands out. */
export const nearMiddle = (
  places: readonly Place[],
  { h, random, w }: Sheet
): Place | undefined => {
  const inside = places.filter(
    ({ x, y }) => x > w * 0.25 && x < w * 0.75 && y > h * 0.25 && y < h * 0.7
  );
  return inside.length > 0 ? pickOf(inside, random) : places[0];
};

/** The brand color that goes with the sheet's own: by chance, one of two. */
export const strongOf = ({ inks, random }: Sheet): string =>
  pickOf(inks.solid.filter((c) => c !== inks.sheet).slice(0, 2), random) ??
  inks.sheet;
