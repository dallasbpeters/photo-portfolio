import type { StudioValues } from "../types";
import type { DrawShape } from "./brandDrawingShapes";

/**
 * The pen the Data Card's drawings are drawn with (brandDrawingCardArt.ts):
 * the card's repeatable random numbers, and lines, circles and polygons on
 * its 100 by 100 square, each painted by role.
 */

export const TAU = Math.PI * 2;

export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

export const num = (value: unknown, fallback: number): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

/** The card's small repeatable random numbers, so a shuffle matches it. */
export const randomOf = (seed: number) => {
  let state = Math.floor(seed) * 9301 + 49_297;
  return () => {
    state = (state * 9301 + 49_297) % 233_280;
    return state / 233_280;
  };
};

export const line = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  extra: Partial<DrawShape> = {}
): DrawShape =>
  ({ stroke: "line", t: "line", x1, x2, y1, y2, ...extra }) as DrawShape;

export const circle = (
  x: number,
  y: number,
  r: number,
  extra: Partial<DrawShape> = {}
): DrawShape =>
  ({ r, stroke: "line", t: "circle", x, y, ...extra }) as DrawShape;

export const poly = (
  pts: number[],
  closed: boolean,
  extra: Partial<DrawShape> = {}
): DrawShape =>
  ({ closed, pts, stroke: "line", t: "poly", ...extra }) as DrawShape;

export const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Partial<DrawShape> = {}
) => poly([x, y, x + w, y, x + w, y + h, x, y + h], true, extra);

/** Points along an oval from one angle to another (screen angles, y down). */
export const arcPts = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  from: number,
  to: number
): number[] => {
  const steps = Math.max(4, Math.ceil((Math.abs(to - from) / TAU) * 64));
  const pts: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = from + ((to - from) * i) / steps;
    pts.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
  }
  return pts;
};

export const oval = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  extra: Partial<DrawShape> = {}
) => poly(arcPts(cx, cy, rx, ry, 0, TAU).slice(0, -2), true, extra);

export interface Inputs {
  amount: number;
  count: number;
  seed: number;
  top: number;
  v: StudioValues;
  values: number[];
}

export type Art = (inputs: Inputs) => DrawShape[];
