import { pick } from "../rng";
import type { ImageTool, RenderContext, StudioValues } from "../types";
import { numOr } from "./cellField";
import {
  colourParams,
  groundOf,
  groundParams,
  isOneOf,
  lineThrough,
} from "./patternCommon";
import { drawPrims, type Prim, primsDoc } from "./prims";
import { noise2 } from "./smoothNoise";

/**
 * Warp Grid: a plain grid of lines, dots or checks pushed out of true by a
 * lens, a twist, ripples, waves or noise. The distortion moves the points of
 * the grid, so a bulge spreads the lines and swells the dots under it. Vector.
 */

const BG = "#f4efe6";
const ground = groundOf(BG);

type Point = [number, number];
type Warp = (x: number, y: number) => Point;

interface Setup {
  cell: number;
  cols: number;
  rows: number;
  warp: Warp;
}

const TAU = Math.PI * 2;

const warpOf = (v: StudioValues, ctx: RenderContext, cell: number): Warp => {
  const k = numOr(v.strength, 60) / 100;
  const cx = (numOr(v.cx, 50) / 100) * ctx.width;
  const cy = (numOr(v.cy, 50) / 100) * ctx.height;
  const reach = (numOr(v.radius, 60) / 100) * Math.min(ctx.width, ctx.height);
  const freq = numOr(v.frequency, 6);
  const polar =
    (f: (r: number, t: number) => { a: number; r: number }): Warp =>
    (x, y) => {
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.hypot(dx, dy);
      const { a, r: to } = f(r, r / reach);
      const angle = Math.atan2(dy, dx) + a;
      return [cx + Math.cos(angle) * to, cy + Math.sin(angle) * to];
    };
  switch (String(v.effect || "bulge")) {
    case "twist":
      return polar((r, t) => ({
        a: t < 1 ? k * Math.PI * (1 - t) ** 2 : 0,
        r,
      }));
    case "ripple": {
      // No taller than the waves are long allows, or the rings fold over.
      const length = reach / freq;
      const height = k * Math.min(cell, (0.8 * length) / TAU);
      return polar((r) => ({
        a: 0,
        r:
          r +
          height * Math.sin((TAU * r) / length) * Math.exp(-r / (reach * 1.5)),
      }));
    }
    case "wave":
      return (x, y) => [
        x + k * cell * 0.5 * Math.sin((TAU * freq * y) / ctx.height),
        y + k * cell * Math.sin((TAU * freq * x) / ctx.width),
      ];
    case "noise": {
      const nx = noise2(Number(v.seed) || 1, reach, 2);
      const ny = noise2((Number(v.seed) || 1) + 101, reach, 2);
      return (x, y) => [
        x + (nx(x, y) - 0.5) * 4 * k * cell,
        y + (ny(x, y) - 0.5) * 4 * k * cell,
      ];
    }
    default:
      // A lens: points under it pushed out from the centre (in, below 0).
      return polar((r, t) => ({
        a: 0,
        r: t < 1 ? r * (1 + 0.8 * k * (1 - t) ** 2) : r,
      }));
  }
};

const setupOf = (v: StudioValues, ctx: RenderContext): Setup => {
  const cols = Math.max(2, Math.round(numOr(v.cells, 20)));
  const cell = ctx.width / cols;
  return {
    cell,
    cols,
    rows: Math.ceil(ctx.height / cell),
    warp: warpOf(v, ctx, cell),
  };
};

/** Points along a straight line, warped; `steps` per cell keeps curves smooth. */
const along = (s: Setup, from: Point, to: Point, steps: number): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) =>
    s.warp(
      from[0] + ((to[0] - from[0]) * i) / steps,
      from[1] + ((to[1] - from[1]) * i) / steps
    )
  );

const lines = (v: StudioValues, ctx: RenderContext, s: Setup): Prim[] => {
  const margin = s.cell * 2;
  let d = "";
  for (let row = -2; row <= s.rows + 2; row += 1) {
    const y = row * s.cell;
    d += lineThrough(
      along(s, [-margin, y], [ctx.width + margin, y], (s.cols + 4) * 4)
    );
  }
  for (let col = -2; col <= s.cols + 2; col += 1) {
    const x = col * s.cell;
    d += lineThrough(
      along(s, [x, -margin], [x, ctx.height + margin], (s.rows + 4) * 4)
    );
  }
  return [
    {
      d,
      stroke: pick(ctx.palette, 0),
      sw: numOr(v.weight, 1.5),
      t: "path",
    },
  ];
};

const dots = (v: StudioValues, ctx: RenderContext, s: Setup): Prim[] => {
  const out: Prim[] = [];
  const size = (s.cell * numOr(v.dot, 40)) / 200;
  for (let row = -1; row <= s.rows + 1; row += 1) {
    for (let col = -1; col <= s.cols + 1; col += 1) {
      const x = (col + 0.5) * s.cell;
      const y = (row + 0.5) * s.cell;
      const [px, py] = s.warp(x, y);
      // Bigger where the warp spreads the grid, smaller where it squeezes.
      const [qx, qy] = s.warp(x + s.cell, y);
      const stretch = Math.hypot(qx - px, qy - py) / s.cell;
      out.push({
        fill: pick(ctx.palette, 0),
        r: Math.max(0.2, size * stretch),
        t: "circle",
        x: px,
        y: py,
      });
    }
  }
  return out;
};

const checks = (_v: StudioValues, ctx: RenderContext, s: Setup): Prim[] => {
  const out: Prim[] = [];
  const steps = 4;
  for (let row = -1; row <= s.rows; row += 1) {
    for (let col = -1; col <= s.cols; col += 1) {
      const x0 = col * s.cell;
      const y0 = row * s.cell;
      const x1 = x0 + s.cell;
      const y1 = y0 + s.cell;
      const edge = [
        ...along(s, [x0, y0], [x1, y0], steps).slice(0, -1),
        ...along(s, [x1, y0], [x1, y1], steps).slice(0, -1),
        ...along(s, [x1, y1], [x0, y1], steps).slice(0, -1),
        ...along(s, [x0, y1], [x0, y0], steps).slice(0, -1),
      ];
      out.push({
        fill: pick(ctx.palette, (((row + col) % 2) + 2) % 2),
        pts: edge.flat(),
        t: "poly",
      });
    }
  }
  return out;
};

const PATTERNS: Record<
  string,
  (v: StudioValues, ctx: RenderContext, s: Setup) => Prim[]
> = { checks, dots, lines };

const shapesOf = (v: StudioValues, ctx: RenderContext): Prim[] =>
  (PATTERNS[String(v.pattern)] ?? lines)(v, ctx, setupOf(v, ctx));

const isEffect = (...effects: string[]) =>
  isOneOf("effect", "bulge", ...effects);

export const warpGridTool: ImageTool = {
  blurb:
    "A grid of lines, dots or checks pushed out of true by a lens, a twist, ripples, waves or noise. Goes in as an SVG.",
  draw: (g, v, ctx) => drawPrims(g, shapesOf(v, ctx), ctx, ground(v)),
  id: "warp-grid",
  kind: "image",
  looks: [
    { name: "Lens", values: {} },
    {
      name: "Swollen dots",
      values: { cells: 28, pattern: "dots", strength: 90 },
    },
    {
      name: "Twisted checks",
      values: { effect: "twist", pattern: "checks", radius: 80, strength: 70 },
    },
    {
      name: "Ripples",
      values: { effect: "ripple", frequency: 5, strength: 80 },
    },
    { name: "Wavy", values: { effect: "wave", frequency: 3, strength: 70 } },
  ],
  name: "Warp Grid",
  params: [
    {
      default: "lines",
      key: "pattern",
      label: "Grid of",
      options: [
        { label: "Lines", value: "lines" },
        { label: "Dots", value: "dots" },
        { label: "Checks", value: "checks" },
      ],
      type: "select",
    },
    {
      default: "bulge",
      key: "effect",
      label: "Warped by",
      options: [
        { label: "A lens", value: "bulge" },
        { label: "A twist", value: "twist" },
        { label: "Ripples", value: "ripple" },
        { label: "Waves", value: "wave" },
        { label: "Noise", value: "noise" },
      ],
      type: "select",
    },
    {
      default: 60,
      key: "strength",
      label: "Strength (below 0 turns it about)",
      max: 100,
      min: -100,
      type: "range",
    },
    {
      default: 20,
      key: "cells",
      label: "Squares across",
      max: 80,
      min: 2,
      type: "range",
    },
    {
      default: 60,
      key: "radius",
      label: "Reach (%)",
      max: 150,
      min: 10,
      type: "range",
      when: isEffect("bulge", "twist", "ripple", "noise"),
    },
    {
      default: 6,
      key: "frequency",
      label: "How many waves",
      max: 20,
      min: 1,
      step: 0.5,
      type: "range",
      when: isEffect("ripple", "wave"),
    },
    {
      default: 50,
      key: "cx",
      label: "Centre across (%)",
      max: 150,
      min: -50,
      type: "range",
      when: isEffect("bulge", "twist", "ripple"),
    },
    {
      default: 50,
      key: "cy",
      label: "Centre down (%)",
      max: 150,
      min: -50,
      type: "range",
      when: isEffect("bulge", "twist", "ripple"),
    },
    {
      default: 1.5,
      key: "weight",
      label: "Line weight",
      max: 12,
      min: 0.25,
      step: 0.25,
      type: "range",
      when: isOneOf("pattern", "lines", "lines"),
    },
    {
      default: 40,
      key: "dot",
      label: "Dot size (%)",
      max: 100,
      min: 5,
      type: "range",
      when: isOneOf("pattern", "lines", "dots"),
    },
    ...colourParams(2, "Colours"),
    ...groundParams(BG),
  ],
  render: (v, ctx) => primsDoc(shapesOf(v, ctx), ctx, ground(v)),
  vector: true,
};
