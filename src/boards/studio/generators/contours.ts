import { pick, r2 } from "../rng";
import type { ImageTool, RenderContext, StudioValues } from "../types";
import { numOr } from "./cellField";
import {
  byColour,
  colourParams,
  groundOf,
  groundParams,
} from "./patternCommon";
import { drawPrims, type Prim, primsDoc } from "./prims";
import { noise2 } from "./smoothNoise";

/**
 * Contours: the lines of a map, where a smooth surface crosses evenly spaced
 * heights. The surface is noise, rings about a centre, or a mix of the two
 * for wobbly rings. Every few lines can be heavier, as on a survey map.
 * Traced cell by cell (marching squares). Vector.
 */

const BG = "#f2ede3";
const ground = groundOf(BG);

/** Heights over a grid of points, 0 to 1. */
const surface = (v: StudioValues, ctx: RenderContext) => {
  const cols = Math.max(16, Math.round(numOr(v.detail, 120)));
  const step = ctx.width / cols;
  const rows = Math.ceil(ctx.height / step) + 1;
  const scale = (numOr(v.scale, 40) / 100) * ctx.width;
  const noise = noise2(Number(v.seed) || 1, scale, 3);
  const rings = numOr(v.rings, 0) / 100;
  const cx = (numOr(v.cx, 50) / 100) * ctx.width;
  const cy = (numOr(v.cy, 50) / 100) * ctx.height;
  const reach = Math.hypot(ctx.width, ctx.height) / 2;
  const heights = new Float32Array((cols + 1) * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col <= cols; col += 1) {
      const x = col * step;
      const y = row * step;
      const ring = Math.min(1, Math.hypot(x - cx, y - cy) / reach);
      heights[row * (cols + 1) + col] =
        noise(x, y) * (1 - rings) + ring * rings;
    }
  }
  // Noise keeps to the middle heights; stretched, every line has a place.
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (const h of heights) {
    low = Math.min(low, h);
    high = Math.max(high, h);
  }
  const span = high - low || 1;
  for (let i = 0; i < heights.length; i += 1) {
    heights[i] = ((heights[i] ?? 0) - low) / span;
  }
  return { cols, heights, rows, step };
};

/** Where the line at `level` crosses between two corners, 0 to 1. */
const cross = (a: number, b: number, level: number) =>
  a === b ? 0.5 : (level - a) / (b - a);

/**
 * The segments of one height in one cell, as path data. Corners: a top left,
 * b top right, c bottom right, d bottom left.
 */
const cellSegments = (
  x: number,
  y: number,
  s: number,
  [a, b, c, d]: [number, number, number, number],
  level: number
): string => {
  const kind =
    (a > level ? 8 : 0) +
    (b > level ? 4 : 0) +
    (c > level ? 2 : 0) +
    (d > level ? 1 : 0);
  if (kind === 0 || kind === 15) {
    return "";
  }
  const top = `${r2(x + s * cross(a, b, level))} ${r2(y)}`;
  const right = `${r2(x + s)} ${r2(y + s * cross(b, c, level))}`;
  const bottom = `${r2(x + s * cross(d, c, level))} ${r2(y + s)}`;
  const left = `${r2(x)} ${r2(y + s * cross(a, d, level))}`;
  const seg = (p: string, q: string) => `M${p}L${q}`;
  switch (kind) {
    case 1:
    case 14:
      return seg(left, bottom);
    case 2:
    case 13:
      return seg(bottom, right);
    case 3:
    case 12:
      return seg(left, right);
    case 4:
    case 11:
      return seg(top, right);
    case 5:
      return seg(left, top) + seg(bottom, right);
    case 6:
    case 9:
      return seg(top, bottom);
    case 7:
    case 8:
      return seg(left, top);
    default:
      return seg(left, bottom) + seg(top, right);
  }
};

const shapesOf = (v: StudioValues, ctx: RenderContext): Prim[] => {
  const { cols, heights, rows, step } = surface(v, ctx);
  const levels = Math.max(2, Math.round(numOr(v.levels, 18)));
  const every = Math.round(numOr(v.every, 5));
  const sw = numOr(v.weight, 1.5);
  const banded = v.colourBy === "bands";
  const thin = byColour();
  const heavy = byColour();
  const at = (col: number, row: number) => heights[row * (cols + 1) + col] ?? 0;
  for (let k = 1; k < levels; k += 1) {
    const level = k / levels;
    const colour = pick(ctx.palette, banded ? k : 0);
    const into = every > 0 && k % every === 0 ? heavy : thin;
    let d = "";
    for (let row = 0; row < rows - 1; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        d += cellSegments(
          col * step,
          row * step,
          step,
          [
            at(col, row),
            at(col + 1, row),
            at(col + 1, row + 1),
            at(col, row + 1),
          ],
          level
        );
      }
    }
    if (d) {
      into.add(colour, d);
    }
  }
  return [
    ...thin.entries().map(({ colour, d }) => ({
      d,
      stroke: colour,
      sw,
      t: "path" as const,
    })),
    ...heavy.entries().map(({ colour, d }) => ({
      d,
      stroke: colour,
      sw: sw * 2.2,
      t: "path" as const,
    })),
  ];
};

export const contoursTool: ImageTool = {
  blurb:
    "The lines of a map: where a smooth surface of noise or rings crosses evenly spaced heights, with every few lines heavier. Goes in as an SVG.",
  draw: (g, v, ctx) => drawPrims(g, shapesOf(v, ctx), ctx, ground(v)),
  id: "contours",
  kind: "image",
  looks: [
    { name: "Survey map", values: {} },
    { name: "Wobbly rings", values: { every: 0, levels: 24, rings: 70 } },
    {
      name: "Bands of colour",
      values: { colourBy: "bands", every: 0, levels: 12, weight: 3 },
    },
    {
      name: "Fine and dense",
      values: { detail: 220, levels: 48, weight: 0.75 },
    },
  ],
  name: "Contours",
  params: [
    {
      default: 18,
      key: "levels",
      label: "Lines",
      max: 80,
      min: 2,
      type: "range",
    },
    {
      default: 40,
      key: "scale",
      label: "Size of the hills (%)",
      max: 150,
      min: 5,
      type: "range",
    },
    {
      default: 0,
      key: "rings",
      label: "Rings about a centre (%)",
      max: 100,
      min: 0,
      type: "range",
    },
    {
      default: 50,
      key: "cx",
      label: "Centre across (%)",
      max: 150,
      min: -50,
      type: "range",
      when: (v) => numOr(v.rings, 0) > 0,
    },
    {
      default: 50,
      key: "cy",
      label: "Centre down (%)",
      max: 150,
      min: -50,
      type: "range",
      when: (v) => numOr(v.rings, 0) > 0,
    },
    {
      default: 1.5,
      key: "weight",
      label: "Line weight",
      max: 12,
      min: 0.25,
      step: 0.25,
      type: "range",
    },
    {
      default: 5,
      key: "every",
      label: "Every nth line heavier (0 for none)",
      max: 10,
      min: 0,
      type: "range",
    },
    {
      default: "one",
      key: "colourBy",
      label: "Colour",
      options: [
        { label: "One colour", value: "one" },
        { label: "Bands (the colours below)", value: "bands" },
      ],
      type: "select",
    },
    {
      default: 120,
      key: "detail",
      label: "Smoothness",
      max: 260,
      min: 30,
      type: "range",
    },
    ...colourParams(3, "Colours"),
    ...groundParams(BG),
  ],
  render: (v, ctx) => primsDoc(shapesOf(v, ctx), ctx, ground(v)),
  vector: true,
};
