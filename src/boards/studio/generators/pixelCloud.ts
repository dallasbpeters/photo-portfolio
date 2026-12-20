import { colorsOf } from "../chosenColors";
import { r2 } from "../rng";
import type { ImageTool, RenderContext, StudioValues } from "../types";
import { numOr } from "./cellField";
import { drawPrims, type Prim, primsDoc } from "./prims";
import { noise2 } from "./smoothNoise";

/**
 * Pixel Cloud: soft noise drawn as a grid of square cells, stepped through a
 * few colors with an ordered (Bayer) dither so the edges break up into
 * checkerboard pixels. The cloud rises from one side of the picture, the
 * way the viaskai deck draws its brand art. Each color is one path of
 * squares, so even a dense cloud stays a small SVG. Vector.
 */

type From = "all" | "bottom" | "center" | "left" | "right" | "top";

/** The 4×4 ordered-dither matrix: thresholds 0–15. */
const BAYER: readonly (readonly number[])[] = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const BAYER_SIZE = 4;
const BAYER_STEPS = 16;

/** Where the first color starts at the middle Amount, and how far they run. */
const LEVEL_START = 0.4;
const LEVEL_SPAN = 0.32;
/** How far Amount moves the first level, end to end. */
const AMOUNT_REACH = 0.5;
/** The cloud's strength at its thin side and how much it gains across. */
const SHAPE_FLOOR = 0.3;
const SHAPE_GAIN = 1.1;
/** Half a square's diagonal: the farthest a cell sits from the middle. */
const HALF_DIAGONAL = Math.SQRT1_2;

/** How strong the cloud is at a cell, 0–1 across and down, by its side. */
const lean = (from: From, u: number, v: number): number => {
  if (from === "all") {
    return 1;
  }
  if (from === "center") {
    const d = Math.hypot(u - 0.5, v - 0.5) / HALF_DIAGONAL;
    return SHAPE_FLOOR + SHAPE_GAIN * (1 - Math.min(1, d));
  }
  const toward: Record<Exclude<From, "all" | "center">, number> = {
    bottom: v,
    left: 1 - u,
    right: u,
    top: 1 - v,
  };
  return SHAPE_FLOOR + SHAPE_GAIN * toward[from];
};

/** The value each color starts at, lowest color first. */
export const levelsFor = (count: number, amount: number): number[] => {
  const start = LEVEL_START + ((50 - amount) / 100) * AMOUNT_REACH;
  return Array.from({ length: count }, (_, k) =>
    count > 1 ? start + (LEVEL_SPAN * k) / (count - 1) : start
  );
};

/** One square cell, appended to its color's path. */
const square = (x: number, y: number, w: number, h: number): string =>
  `M${r2(x)} ${r2(y)}h${r2(w)}v${r2(h)}h${r2(-w)}z`;

const shapesOf = (v: StudioValues, ctx: RenderContext): Prim[] => {
  const cols = Math.max(2, Math.round(numOr(v.columns, 76)));
  const size = ctx.width / cols;
  const rows = Math.max(1, Math.round(ctx.height / size));
  const cellH = ctx.height / rows;
  const colors = colorsOf(v.colors, ctx.palette, 4);
  const levels = levelsFor(colors.length, numOr(v.amount, 50));
  const spread = numOr(v.spread, 22) / 100;
  const gap = Math.min(0.9, numOr(v.gap, 0) / 100);
  const from = String(v.from || "right") as From;
  const at = noise2(Math.round(numOr(v.seed, 11)), numOr(v.puff, 14), 3);
  const paths: string[] = colors.map(() => "");
  for (let j = 0; j < rows; j += 1) {
    const row = BAYER[j % BAYER_SIZE] ?? [];
    for (let i = 0; i < cols; i += 1) {
      const value = at(i, j) * lean(from, i / cols, j / rows);
      const nudge = ((row[i % BAYER_SIZE] ?? 0) + 0.5) / BAYER_STEPS - 0.5;
      for (let k = colors.length - 1; k >= 0; k -= 1) {
        if (value > (levels[k] ?? 1) + nudge * spread) {
          const inset = (size * gap) / 2;
          paths[k] += square(
            i * size + inset,
            j * cellH + inset,
            size - inset * 2,
            cellH - inset * 2
          );
          break;
        }
      }
    }
  }
  return paths.flatMap((d, k) =>
    d ? [{ d, fill: colors[k] ?? "#000000", t: "path" as const }] : []
  );
};

const groundOf = (v: StudioValues) =>
  v.fill === true ? String(v.bg || "#faf8f1") : null;

export const pixelCloudTool: ImageTool = {
  blurb:
    "Soft clouds drawn as square pixels on a grid, stepped through a few colors with a checkerboard dither at the edges. Rises from any side, like the brand art behind a slide. Goes in as an SVG.",
  draw: (g, v, ctx) => drawPrims(g, shapesOf(v, ctx), ctx, groundOf(v)),
  id: "pixel-cloud",
  kind: "image",
  looks: [
    { name: "Rising from the right", values: {} },
    {
      name: "Band along the bottom",
      values: { columns: 240, from: "bottom", puff: 20, spread: 20 },
    },
    {
      name: "Tall side panel",
      values: { columns: 52, from: "right", puff: 12, spread: 25 },
    },
    {
      name: "Picture fill on paper",
      values: { amount: 70, columns: 96, fill: true, from: "bottom" },
    },
    {
      name: "Centered burst, open squares",
      values: { columns: 64, from: "center", gap: 20 },
    },
  ],
  name: "Pixel Cloud",
  params: [
    {
      default: 76,
      key: "columns",
      label: "Squares across",
      max: 320,
      min: 8,
      type: "range",
    },
    {
      default: "right",
      key: "from",
      label: "Cloud rises from",
      options: [
        { label: "Right", value: "right" },
        { label: "Left", value: "left" },
        { label: "Bottom", value: "bottom" },
        { label: "Top", value: "top" },
        { label: "Center", value: "center" },
        { label: "Everywhere", value: "all" },
      ],
      type: "select",
    },
    {
      default: 50,
      key: "amount",
      label: "Cloud amount (%)",
      max: 100,
      min: 0,
      type: "range",
    },
    {
      default: 14,
      key: "puff",
      label: "Puff size (squares)",
      max: 80,
      min: 2,
      type: "range",
    },
    {
      default: 22,
      key: "spread",
      label: "Dither at the edges (%)",
      max: 60,
      min: 0,
      type: "range",
    },
    {
      default: 0,
      key: "gap",
      label: "Gap between squares (%)",
      max: 60,
      min: 0,
      type: "range",
    },
    {
      count: 4,
      key: "colors",
      label: "Colors, thinnest to densest",
      max: 6,
      type: "colors",
    },
    {
      default: false,
      key: "fill",
      label: "Fill the background",
      type: "checkbox",
    },
    {
      default: "#faf8f1",
      key: "bg",
      label: "Background",
      type: "color",
      when: (v) => v.fill === true,
    },
    { key: "seed", label: "Variation", type: "seed" },
  ],
  render: (v, ctx) => primsDoc(shapesOf(v, ctx), ctx, groundOf(v)),
  vector: true,
};
