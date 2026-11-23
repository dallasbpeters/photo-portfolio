import { pick, rng } from "../rng";
import type { ImageTool, RenderContext, StudioValues } from "../types";
import { numOr } from "./cellField";
import {
  byColour,
  colourParams,
  groundOf,
  groundParams,
  isOneOf,
  pt,
} from "./patternCommon";
import { drawPrims, type Prim, primsDoc } from "./prims";

/**
 * Tiles: one small motif per square cell, turned at random, so the cells join
 * up into a pattern none of them has alone — arcs that run into winding
 * paths, diagonals that make a maze, half-squares, quarter discs. How random
 * the turns are is a setting: none gives a regular pattern. Vector.
 */

const BG = "#f4efe6";
const ground = groundOf(BG);

interface Cell {
  /** Which colour, by index into the palette. */
  colour: number;
  /** Which way it's turned: 0 to 3. */
  turn: number;
  x: number;
  y: number;
}

/** A quarter-circle arc about (cx, cy), from angle a0 to a1 in degrees. */
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const at = (a: number) =>
    pt(
      cx + Math.cos((a * Math.PI) / 180) * r,
      cy + Math.sin((a * Math.PI) / 180) * r
    );
  return `M${at(a0)}A${pt(r, r)} 0 0 ${a1 > a0 ? 1 : 0} ${at(a1)}`;
};

const cellsOf = (v: StudioValues, ctx: RenderContext) => {
  const cols = Math.max(2, Math.round(numOr(v.cells, 12)));
  const size = ctx.width / cols;
  const rows = Math.ceil(ctx.height / size);
  const rand = rng(Number(v.seed) || 1);
  const chance = numOr(v.chance, 50) / 100;
  const colours = Math.max(1, ctx.palette.length);
  const cells: Cell[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      // Unturned cells alternate, so "no randomness" is a regular pattern.
      const flip = rand() < chance ? 1 : 0;
      const base = (row + col) % 2;
      const spin = Math.floor(rand() * 4);
      cells.push({
        colour: Math.floor(rand() * colours),
        turn: chance > 0 ? (base + flip * (1 + spin)) % 4 : base,
        x: col * size,
        y: row * size,
      });
    }
  }
  return { cells, size };
};

/** Line motifs: one stroked path per colour. */
const LINES: Record<string, (c: Cell, s: number) => string> = {
  arcs: (c, s) =>
    c.turn % 2 === 0
      ? arc(c.x, c.y, s / 2, 0, 90) + arc(c.x + s, c.y + s, s / 2, 180, 270)
      : arc(c.x + s, c.y, s / 2, 90, 180) + arc(c.x, c.y + s, s / 2, 270, 360),
  diagonals: (c, s) =>
    c.turn % 2 === 0
      ? `M${pt(c.x, c.y)}L${pt(c.x + s, c.y + s)}`
      : `M${pt(c.x + s, c.y)}L${pt(c.x, c.y + s)}`,
  weave: (c, s) =>
    c.turn % 2 === 0
      ? `M${pt(c.x + s * 0.15, c.y + s / 2)}L${pt(c.x + s * 0.85, c.y + s / 2)}`
      : `M${pt(c.x + s / 2, c.y + s * 0.15)}L${pt(c.x + s / 2, c.y + s * 0.85)}`,
};

const corner = (c: Cell, s: number, turn: number): [number, number] => {
  const k = turn % 4;
  return [c.x + (k === 1 || k === 2 ? s : 0), c.y + (k >= 2 ? s : 0)];
};

/** Filled motifs: one filled path per colour. */
const FILLS: Record<string, (c: Cell, s: number) => string> = {
  dots: (c, s) => {
    const r = s * [0.12, 0.25, 0.4, 0.25][c.turn];
    const cx = c.x + s / 2;
    const cy = c.y + s / 2;
    return `M${pt(cx - r, cy)}A${pt(r, r)} 0 1 0 ${pt(cx + r, cy)}A${pt(r, r)} 0 1 0 ${pt(cx - r, cy)}Z`;
  },
  quarters: (c, s) => {
    const [cx, cy] = corner(c, s, c.turn);
    const start = c.turn * 90;
    // The arc's first point, then round a quarter turn into the cell.
    const a0 = ((start % 360) * Math.PI) / 180;
    const a1 = (((start + 90) % 360) * Math.PI) / 180;
    return `M${pt(cx, cy)}L${pt(cx + Math.cos(a0) * s, cy + Math.sin(a0) * s)}A${pt(s, s)} 0 0 1 ${pt(cx + Math.cos(a1) * s, cy + Math.sin(a1) * s)}Z`;
  },
  triangles: (c, s) => {
    const points = [0, 1, 2, 3]
      .filter((k) => k !== (c.turn + 2) % 4)
      .map((k) => corner(c, s, k));
    return `M${points.map(([x, y]) => pt(x, y)).join("L")}Z`;
  },
};

const shapesOf = (v: StudioValues, ctx: RenderContext): Prim[] => {
  const mode = String(v.mode || "arcs");
  const { cells, size } = cellsOf(v, ctx);
  const paths = byColour();
  const line = LINES[mode];
  if (line) {
    // Lines take the first colour: the path, not the cell, is the motif.
    const colour = pick(ctx.palette, 0);
    for (const c of cells) {
      paths.add(colour, line(c, size));
    }
    const sw = (size * numOr(v.weight, 12)) / 100;
    return paths
      .entries()
      .map(({ colour: stroke, d }) => ({ d, stroke, sw, t: "path" }));
  }
  const fill = FILLS[mode] ?? FILLS.triangles;
  for (const c of cells) {
    paths.add(pick(ctx.palette, c.colour), fill(c, size));
  }
  return paths
    .entries()
    .map(({ colour, d }) => ({ d, fill: colour, t: "path" }));
};

const isLine = isOneOf("mode", "arcs", ...Object.keys(LINES));

export const tilesTool: ImageTool = {
  blurb:
    "One small motif per square, turned at random so the squares join up: winding arcs, a diagonal maze, a weave, half-squares, quarter discs or dots. Goes in as an SVG.",
  draw: (g, v, ctx) => drawPrims(g, shapesOf(v, ctx), ctx, ground(v)),
  id: "tiles",
  kind: "image",
  looks: [
    { name: "Winding arcs", values: {} },
    { name: "Maze", values: { cells: 24, mode: "diagonals", weight: 10 } },
    { name: "Half squares", values: { cells: 10, mode: "triangles" } },
    { name: "Quarter discs", values: { cells: 8, mode: "quarters" } },
    { name: "Regular arcs", values: { cells: 10, chance: 0 } },
  ],
  name: "Tiles",
  params: [
    {
      default: "arcs",
      key: "mode",
      label: "Motif",
      options: [
        { label: "Arcs", value: "arcs" },
        { label: "Diagonals (a maze)", value: "diagonals" },
        { label: "Weave", value: "weave" },
        { label: "Half squares", value: "triangles" },
        { label: "Quarter discs", value: "quarters" },
        { label: "Dots of four sizes", value: "dots" },
      ],
      type: "select",
    },
    {
      default: 12,
      key: "cells",
      label: "Squares across",
      max: 60,
      min: 2,
      type: "range",
    },
    {
      default: 50,
      key: "chance",
      label: "Randomness",
      max: 100,
      min: 0,
      type: "range",
    },
    {
      default: 12,
      key: "weight",
      label: "Line weight (% of a square)",
      max: 50,
      min: 1,
      type: "range",
      when: isLine,
    },
    ...colourParams(3, "Colours"),
    ...groundParams(BG),
  ],
  render: (v, ctx) => primsDoc(shapesOf(v, ctx), ctx, ground(v)),
  vector: true,
};
