import { pick, rng } from "../rng";
import type { ImageTool, RenderContext, StudioValues } from "../types";
import { numOr } from "./cellField";
import { faded } from "./mosaicFeather";
import { groundOf } from "./patternCommon";
import { drawPrims, type Prim, primsDoc } from "./prims";
import { SHAPES_BG, SHAPES_LOOKS, SHAPES_PARAMS } from "./shapesParams";

/**
 * Shapes: one shape, repeated along a path — a spiral, a ring, a line, a
 * grid, looping curves, a rose, or stacked on one point. Along the copies,
 * the turn, size, spacing, colour and opacity each change by their own
 * curve (bend), can move in steps, and each copy can stand up with depth.
 * The path swings to either side and turns as a whole. Vector.
 */

const ground = groundOf(SHAPES_BG);
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/** Shapes drawn about the origin, one unit across from the centre. */
const polygon = (sides: number, inner = 1) => {
  const n = Math.max(3, Math.round(sides));
  const points: string[] = [];
  const corners = inner === 1 ? n : n * 2;
  for (let k = 0; k < corners; k += 1) {
    const r = inner !== 1 && k % 2 === 1 ? inner : 1;
    const a = -Math.PI / 2 + (k * TAU) / corners;
    points.push(
      `${(Math.cos(a) * r).toFixed(4)} ${(Math.sin(a) * r).toFixed(4)}`
    );
  }
  return `M${points.join("L")}Z`;
};

const UNIT: Record<string, (sides: number) => string> = {
  bar: () => "M-1 -0.16H1V0.16H-1Z",
  circle: () => "M-1 0A1 1 0 1 0 1 0A1 1 0 1 0 -1 0Z",
  line: () => "M-1 0L1 0",
  petal: () => "M0 -1Q0.62 0 0 1Q-0.62 0 0 -1Z",
  polygon: (sides) => polygon(sides),
  square: () => "M-0.75 -0.75H0.75V0.75H-0.75Z",
  star: (sides) => polygon(sides, 0.45),
  triangle: () => polygon(3),
};

type Point = [number, number];

interface Path {
  /** Where the t-th of the way along is, t from 0 to 1. */
  at: (t: number) => Point;
  /** Whether the path closes on itself, so the last copy isn't the first. */
  closed: boolean;
}

/** The paths, about the origin, `r` out at most. */
const PATHS: Record<
  string,
  (r: number, turns: number, n: number, aspect: number) => Path
> = {
  centre: () => ({ at: () => [0, 0], closed: false }),
  grid: (r, _turns, n, aspect) => {
    const cols = Math.max(1, Math.round(Math.sqrt(n * aspect)));
    const rows = Math.max(1, Math.ceil(n / cols));
    const w = r * 2 * Math.sqrt(aspect);
    const h = (r * 2) / Math.sqrt(aspect);
    return {
      at: (t) => {
        const i = Math.round(t * (n - 1));
        const col = i % cols;
        const row = Math.floor(i / cols);
        return [
          cols > 1 ? (col / (cols - 1) - 0.5) * w : 0,
          rows > 1 ? (row / (rows - 1) - 0.5) * h : 0,
        ];
      },
      closed: false,
    };
  },
  // Across the long side, so a line or a wave runs edge to edge.
  line: (r, _turns, _n, aspect) => ({
    at: (t) => [(t * 2 - 1) * r * Math.max(1, aspect), 0],
    closed: false,
  }),
  loops: (r, turns) => ({
    at: (t) => [
      r * Math.sin(TAU * turns * t + Math.PI / 4),
      r * Math.sin(TAU * (turns + 1) * t),
    ],
    closed: true,
  }),
  ring: (r) => ({
    at: (t) => [Math.cos(TAU * t) * r, Math.sin(TAU * t) * r],
    closed: true,
  }),
  rose: (r, turns) => ({
    at: (t) => {
      const a = TAU * t;
      const k = Math.cos(Math.max(1, turns) * a) * r;
      return [Math.cos(a) * k, Math.sin(a) * k];
    },
    closed: true,
  }),
  spiral: (r, turns) => ({
    at: (t) => [
      Math.cos(TAU * turns * t) * r * t,
      Math.sin(TAU * turns * t) * r * t,
    ],
    closed: false,
  }),
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * A curve over 0 to 1: 0 is a straight line; above 0 holds back, then
 * rushes; below 0 rushes, then settles.
 */
export const bend = (t: number, curve: number): number => {
  const c = Math.max(-1, Math.min(1, curve));
  return c >= 0 ? t ** (1 + c * 3) : 1 - (1 - t) ** (1 - c * 3);
};

/** Snapped to `steps` levels, for a stepped look; 0 or 1 leaves it smooth. */
const snap = (t: number, steps: number) =>
  steps > 1 ? Math.min(1, Math.floor(t * steps) / (steps - 1)) : t;

const rgbOf = (hex: string) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) || 0);

/** Two colours mixed, k of the way from a to b. */
export const mix = (a: string, b: string, k: number): string =>
  `#${rgbOf(a)
    .map((v, i) =>
      Math.round(lerp(v, rgbOf(b)[i] ?? 0, Math.max(0, Math.min(1, k))))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;

const colourOf = (
  v: StudioValues,
  ctx: RenderContext,
  i: number,
  t: number
) => {
  const n = Math.max(1, ctx.palette.length);
  const at = bend(t, numOr(v.colourCurve, 0));
  switch (String(v.colourBy || "step")) {
    case "one":
      return pick(ctx.palette, 0);
    case "along":
      return pick(ctx.palette, Math.min(n - 1, Math.floor(at * n)));
    case "blend": {
      if (n === 1) {
        return pick(ctx.palette, 0);
      }
      const x = at * (n - 1);
      const k = Math.min(n - 2, Math.floor(x));
      return mix(pick(ctx.palette, k), pick(ctx.palette, k + 1), x - k);
    }
    default:
      return pick(ctx.palette, i);
  }
};

interface Copy {
  angle: number;
  colour: string;
  opacity: number;
  size: number;
  x: number;
  y: number;
}

/** Where each copy goes, how it's turned, sized and coloured. */
const copiesOf = (v: StudioValues, ctx: RenderContext): Copy[] => {
  const n = Math.max(1, Math.round(numOr(v.count, 120)));
  const short = Math.min(ctx.width, ctx.height);
  const reach = (short / 2) * (numOr(v.spread, 80) / 100);
  const path = (PATHS[String(v.path)] ?? PATHS.spiral)(
    reach,
    numOr(v.turns, 4),
    n,
    ctx.width / ctx.height
  );
  const cx = (numOr(v.cx, 50) / 100) * ctx.width;
  const cy = (numOr(v.cy, 50) / 100) * ctx.height;
  const direction = numOr(v.direction, 0) * DEG;
  const amp = (numOr(v.amplitude, 0) / 100) * reach * 0.5;
  const freq = numOr(v.frequency, 3);
  const phase = numOr(v.phase, 0) * DEG;
  const twist = numOr(v.twist, 6) * DEG;
  const from = (numOr(v.sizeFrom, 4) / 100) * (short / 2);
  const to = (numOr(v.sizeTo, 12) / 100) * (short / 2);
  const jitter = numOr(v.jitter, 0) / 100;
  const steps = Math.round(numOr(v.steps, 0));
  const rand = rng(Number(v.seed) || 1);
  const cos = Math.cos(direction);
  const sin = Math.sin(direction);

  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (path.closed ? n : n - 1);
    const st = snap(t, steps);
    const along = bend(t, numOr(v.spacingCurve, 0));
    const p = path.at(along);
    // Which way the path runs here, for the swing and for facing along it.
    const ahead = path.at(Math.min(1, along + 1e-3));
    const behind = path.at(Math.max(0, along - 1e-3));
    let dx = ahead[0] - behind[0];
    let dy = ahead[1] - behind[1];
    const len = Math.hypot(dx, dy);
    [dx, dy] = len < 1e-9 ? [1, 0] : [dx / len, dy / len];
    const swing = amp * Math.sin(TAU * freq * along + phase);
    const wobble = jitter * reach * 0.15;
    const lx = p[0] - dy * swing + (rand() - 0.5) * wobble;
    const ly = p[1] + dx * swing + (rand() - 0.5) * wobble;
    const turned =
      twist * (n - 1) * bend(st, numOr(v.twistCurve, 0)) +
      (v.follow === true ? Math.atan2(dy, dx) + direction : 0);
    return {
      angle:
        numOr(v.rotation, 0) * DEG + turned + (rand() - 0.5) * jitter * Math.PI,
      colour: colourOf(v, ctx, i, st),
      opacity:
        lerp(
          numOr(v.opacityFrom, 100),
          numOr(v.opacityTo, 100),
          bend(st, numOr(v.fadeCurve, 0))
        ) / 100,
      size: Math.max(
        0.01,
        lerp(from, to, bend(st, numOr(v.sizeCurve, 0))) *
          (1 + (rand() - 0.5) * jitter)
      ),
      x: cx + lx * cos - ly * sin,
      y: cy + lx * sin + ly * cos,
    };
  });
};

export const shapesOf = (v: StudioValues, ctx: RenderContext): Prim[] => {
  const unit = (UNIT[String(v.shape)] ?? UNIT.square)(numOr(v.sides, 6));
  const line = v.shape === "line";
  const style = line ? "outline" : String(v.style || "fill");
  const sw = numOr(v.weight, 2);
  const k = numOr(v.stretch, 0) / 100;
  const sx = k > 0 ? 1 - k * 0.9 : 1;
  const sy = k < 0 ? 1 + k * 0.9 : 1;
  const layers = Math.round(numOr(v.depth, 0));
  const short = Math.min(ctx.width, ctx.height);
  const depthLength = (numOr(v.depthLength, 6) / 100) * short;
  const depthAngle = numOr(v.depthAngle, 135) * DEG;
  const shade = numOr(v.shade, 45) / 100;
  const ink = ctx.palette.at(-1) ?? "#000000";

  const shapeAt = (c: Copy, x: number, y: number, colour: string): Prim => {
    const a = Math.cos(c.angle) * c.size;
    const b = Math.sin(c.angle) * c.size;
    const paint = faded(colour, c.opacity);
    // Filled and outlined: the outline in the last colour, as an ink line.
    const edge = style === "both" ? faded(ink, c.opacity) : paint;
    return {
      d: unit,
      fill: style === "outline" ? null : paint,
      m: [a * sx, b * sx, -b * sy, a * sy, x, y],
      stroke: style === "fill" ? null : edge,
      // Drawn inside the shape's own scale: the weight is divided back out.
      sw: sw / c.size,
      t: "path",
    };
  };

  return copiesOf(v, ctx).flatMap((c) => {
    // Depth: the shape stacked back along an angle, darker the further
    // back, so each copy stands up as a solid.
    const back: Prim[] = [];
    for (let layer = layers; layer >= 1; layer -= 1) {
      const d = (depthLength * layer) / layers;
      back.push(
        shapeAt(
          c,
          c.x + Math.cos(depthAngle) * d,
          c.y + Math.sin(depthAngle) * d,
          mix(c.colour, "#000000", shade * (0.4 + (0.6 * layer) / layers))
        )
      );
    }
    return [...back, shapeAt(c, c.x, c.y, c.colour)];
  });
};

export const shapesTool: ImageTool = {
  blurb:
    "One shape repeated along a spiral, ring, line, grid, loops or a rose. Turn, size, spacing, colour and fade each change along the copies by their own curve; give them depth, steps and a swing. Goes in as an SVG.",
  draw: (g, v, ctx) => drawPrims(g, shapesOf(v, ctx), ctx, ground(v)),
  id: "shapes",
  kind: "image",
  looks: SHAPES_LOOKS,
  name: "Shapes",
  params: SHAPES_PARAMS,
  render: (v, ctx) => primsDoc(shapesOf(v, ctx), ctx, ground(v)),
  vector: true,
};
