import { numOr } from "../generators/cellField";
import { photo } from "./layoutKit";
import type { LayoutKit } from "./layoutTool";

/**
 * A layout's place for pictures. One picture fills it. More than one (the
 * main photo and the "More photos") are set in it as a grid: the Layout
 * section's columns and gap decide the grid, and the Style section's corners
 * and border dress each photo. Every layout with a photo draws it through
 * here, so every layout takes more than one.
 */

interface Box {
  h: number;
  w: number;
  x: number;
  y: number;
}
type Place = LayoutKit["photos"][number] | { picture: null; slot: number };
type Fit = Parameters<typeof photo>[5];

/** How much an empty cell in the last row counts against a grid. */
const EMPTY_COST = 0.6;

/**
 * The columns that make the cells most nearly square in this box, with
 * full rows preferred: four photos go two by two or four across, not
 * three and one.
 */
export const columnsFor = (n: number, w: number, h: number): number => {
  let best = 1;
  let bestMiss = Number.POSITIVE_INFINITY;
  for (let cols = 1; cols <= n; cols += 1) {
    const rows = Math.ceil(n / cols);
    const empty = (rows * cols - n) / (rows * cols);
    const miss = Math.abs(Math.log(w / cols / (h / rows))) + empty * EMPTY_COST;
    if (miss < bestMiss) {
      best = cols;
      bestMiss = miss;
    }
  }
  return best;
};

/** The gap between photos, in pixels, from the Layout section. */
export const photoGap = (k: LayoutKit): number =>
  (numOr(k.v.picGap, 15) * k.u) / 10;

/** Each picture in its cell of an even grid over the box. */
export const photoCells = (
  k: LayoutKit,
  places: Place[],
  box: Box,
  empty: string,
  shape: "circle" | "rect" = "rect",
  radius = 0,
  fit: Fit = "cover"
): string => {
  const n = places.length;
  const gap = photoGap(k);
  const cols =
    k.gridCols > 0 ? Math.min(n, k.gridCols) : columnsFor(n, box.w, box.h);
  const rows = Math.ceil(n / cols);
  const w = Math.max(1, (box.w - gap * (cols - 1)) / cols);
  const h = Math.max(1, (box.h - gap * (rows - 1)) / rows);
  return places
    .map((place, i) => {
      const row = Math.floor(i / cols);
      // The last row, when short, is centred under the rest.
      const inRow = row === rows - 1 ? n - row * cols : cols;
      const indent = ((cols - inRow) * (w + gap)) / 2;
      const col = i % cols;
      const x = box.x + indent + col * (w + gap);
      const y = box.y + row * (h + gap);
      // A circle is as wide as the cell is short, in the cell's middle.
      const d = Math.min(w, h);
      const cell =
        shape === "circle"
          ? { h: d, w: d, x: x + (w - d) / 2, y: y + (h - d) / 2 }
          : { h, w, x, y };
      return photo(place.picture, cell, empty, shape, radius, fit, place.slot);
    })
    .join("");
};

/**
 * The layout's photo place: the one picture, or every picture in a grid.
 * `places` defaults to every picture the layout has; with none, the empty
 * place still shows where the photo goes.
 */
export const photoArea = (
  k: LayoutKit,
  box: Box,
  empty: string,
  shape: "circle" | "rect" = "rect",
  radius = 0,
  fit: Fit = "cover",
  places: Place[] = k.photos
): string => {
  if (places.length > 1) {
    return photoCells(k, places, box, empty, shape, radius, fit);
  }
  const [only] = places;
  return photo(
    only?.picture ?? null,
    box,
    empty,
    shape,
    radius,
    fit,
    only?.slot ?? 0
  );
};
