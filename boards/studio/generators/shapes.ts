import { colorsOf } from "../chosenColors";
import { pick, rng } from "../rng";
import type { ImageTool, RenderContext, StudioValues } from "../types";
import { numOr } from "./cellField";
import { faded } from "./mosaicFeather";
import { groundOf, pt } from "./patternCommon";
import { drawPrims, type Prim, primsDoc } from "./prims";
import {
  type Interaction,
  instancesOf,
  instanceView,
  instanceWrite,
  interact,
} from "./shapesInstances";
import { SHAPES_BG, SHAPES_LOOKS, SHAPES_PARAMS } from "./shapesParams";
import { svgUnit, times } from "./svgShape";
import { outlineFontFor, textWidth, trackingOf } from "./vectorType";

/**
 * Shapes: one shape, repeated along a path — a spiral, a ring, a line, a
 * grid, looping curves, a rose, or stacked on one point. Along the copies,
 * the turn, size, spacing, color and opacity each change by their own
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

/** Two colors mixed, k of the way from a to b. */
export const mix = (a: string, b: string, k: number): string =>
  `#${rgbOf(a)
    .map((v, i) =>
      Math.round(lerp(v, rgbOf(b)[i] ?? 0, Math.max(0, Math.min(1, k))))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;

const colorOf = (v: StudioValues, ctx: RenderContext, i: number, t: number) => {
  const n = Math.max(1, ctx.palette.length);
  const at = bend(t, numOr(v.colorCurve, 0));
  switch (String(v.colorBy || "step")) {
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
  color: string;
  /** Mirrored across its own upright: every other copy, by choice. */
  flip: boolean;
  /** Its place in the run, for one letter per copy. */
  index: number;
  opacity: number;
  size: number;
  x: number;
  y: number;
}

/** Which way a copy faces, on top of its rotation and turn. */
const FACING: Record<
  string,
  (o: {
    along: number;
    rand: () => number;
    x: number;
    y: number;
    cx: number;
    cy: number;
  }) => number
> = {
  along: ({ along }) => along,
  away: ({ cx, cy, x, y }) => Math.atan2(y - cy, x - cx),
  centre: ({ cx, cy, x, y }) => Math.atan2(cy - y, cx - x),
  none: () => 0,
  random: ({ rand }) => rand() * TAU,
};

/** The facing chosen, reading the older "Face along the path" setting too. */
const facingOf = (v: StudioValues) => {
  if (typeof v.face === "string" && v.face in FACING) {
    return v.face;
  }
  return v.follow === true ? "along" : "none";
};

const textOf = (v: StudioValues) => {
  const text = String(v.text ?? "PRETEXT").trim();
  return text || "PRETEXT";
};

/**
 * Text as a shape: set in an outline face (vectorType.ts), centred on the
 * copy's point at about the size of the other shapes, so it turns, sizes
 * and repeats like them and stays vector. Whole on every copy, or one
 * letter per copy, spelling the text along the path. Null until the face
 * has loaded; the preview redraws when it arrives.
 */
const textUnits = (v: StudioValues): ((index: number) => string) | null => {
  const font = outlineFontFor(
    String(v.font || "DM Sans"),
    Number(v.fontWeight) || 800
  );
  if (!font) {
    return null;
  }
  const em = 2 * (numOr(v.textSize, 100) / 100);
  const track = trackingOf(v.textTracking);
  const text = textOf(v);
  const letters = [...text.replace(/\s+/g, "")];
  const cache = new Map<string, string>();
  const setOf = (run: string) => {
    const had = cache.get(run);
    if (had !== undefined) {
      return had;
    }
    const w = textWidth(font, run, em, track);
    const d = font
      .getPath(run, -w / 2, em * 0.35, em, { letterSpacing: track })
      .toPathData(3);
    cache.set(run, d);
    return d;
  };
  return v.letters === "each"
    ? (index) => setOf(letters[index % Math.max(1, letters.length)] ?? "")
    : () => setOf(text);
};

/** Where each copy goes, how it's turned, sized and colored. */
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
  // Trim: only this stretch of the path is used.
  const trimFrom = numOr(v.trimFrom, 0) / 100;
  const trimTo = numOr(v.trimTo, 100) / 100;
  const rock = numOr(v.rock, 0) * DEG;
  const rockWaves = numOr(v.rockWaves, 3);
  const alternate = String(v.alternate || "none");
  const face = FACING[facingOf(v)] ?? FACING.none;
  const rand = rng(Number(v.seed) || 1);
  const turnRand = rng((Number(v.seed) || 1) + 31);
  const cos = Math.cos(direction);
  const sin = Math.sin(direction);

  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (path.closed ? n : n - 1);
    const st = snap(t, steps);
    const along = lerp(trimFrom, trimTo, bend(t, numOr(v.spacingCurve, 0)));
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
    const x = cx + lx * cos - ly * sin;
    const y = cy + lx * sin + ly * cos;
    const odd = i % 2 === 1;
    const turned =
      twist * (n - 1) * bend(st, numOr(v.twistCurve, 0)) +
      face({
        along: Math.atan2(dy, dx) + direction,
        cx,
        cy,
        rand: turnRand,
        x,
        y,
      }) +
      rock * Math.sin(TAU * rockWaves * t) +
      (alternate === "turn" && odd ? Math.PI : 0);
    return {
      angle:
        numOr(v.rotation, 0) * DEG + turned + (rand() - 0.5) * jitter * Math.PI,
      color: colorOf(v, ctx, i, st),
      flip: alternate === "mirror" && odd,
      index: i,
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
      x,
      y,
    };
  });
};

/**
 * Symmetry: the whole set turned about the centre, n ways, and mirrored
 * across the upright through it if asked. Each set is kept apart, so lines
 * that connect the copies join within a set, not across them.
 */
const symmetric = (
  v: StudioValues,
  ctx: RenderContext,
  copies: Copy[]
): Copy[][] => {
  const ways = Math.max(1, Math.round(numOr(v.symmetry, 1)));
  const cx = (numOr(v.cx, 50) / 100) * ctx.width;
  const cy = (numOr(v.cy, 50) / 100) * ctx.height;
  const sets: Copy[][] = [];
  for (let k = 0; k < ways; k += 1) {
    const a = (TAU * k) / ways;
    const c = Math.cos(a);
    const s = Math.sin(a);
    sets.push(
      copies.map((p) => ({
        ...p,
        angle: p.angle + a,
        x: cx + (p.x - cx) * c - (p.y - cy) * s,
        y: cy + (p.x - cx) * s + (p.y - cy) * c,
      }))
    );
  }
  if (v.mirror === true) {
    for (const set of [...sets]) {
      sets.push(
        set.map((p) => ({
          ...p,
          angle: Math.PI - p.angle,
          flip: !p.flip,
          x: 2 * cx - p.x,
        }))
      );
    }
  }
  return sets;
};

/** A smooth curve through the points (Catmull-Rom, as cubic Béziers). */
const smoothThrough = (pts: { x: number; y: number }[], closed: boolean) => {
  const n = pts.length;
  if (n < 2) {
    return "";
  }
  const at = (i: number) =>
    pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))] ?? pts[0];
  let d = `M${pt(pts[0].x, pts[0].y)}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i += 1) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    d += `C${pt(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6)} ${pt(p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6)} ${pt(p2.x, p2.y)}`;
  }
  return closed ? `${d}Z` : d;
};

/** Lines that connect the copies of one set: [from, to] pairs, or a curve. */
const connections = (
  v: StudioValues,
  ctx: RenderContext,
  set: Copy[]
): { color: string; d: string }[] => {
  const mode = String(v.connect || "none");
  const n = set.length;
  if (mode === "none" || n < 2) {
    return [];
  }
  const ink = ctx.palette.at(-1) ?? "#000000";
  const byCopy = v.connectColor === "copies";
  const opacity = numOr(v.connectOpacity, 100) / 100;
  const tone = (c: Copy) => faded(byCopy ? c.color : ink, opacity);
  const segment = (a: Copy, b: Copy) => ({
    color: tone(a),
    d: `M${pt(a.x, a.y)}L${pt(b.x, b.y)}`,
  });
  if (mode === "smooth") {
    return [{ color: tone(set[0]), d: smoothThrough(set, false) }];
  }
  if (mode === "centre") {
    const cx = (numOr(v.cx, 50) / 100) * ctx.width;
    const cy = (numOr(v.cy, 50) / 100) * ctx.height;
    const middle = { ...set[0], x: cx, y: cy };
    return set
      .map((c) => segment(middle, c))
      .map((s, i) => ({
        ...s,
        color: tone(set[i] ?? set[0]),
      }));
  }
  const skip = mode === "web" ? Math.max(1, Math.round(numOr(v.skip, 7))) : 1;
  const pairs = mode === "chain" ? n - 1 : n;
  return Array.from({ length: pairs }, (_, i) =>
    segment(set[i] ?? set[0], set[(i + skip) % n] ?? set[0])
  );
};

/** Connecting lines as paths: one per color, as few as the colors allow. */
const linesOf = (
  v: StudioValues,
  ctx: RenderContext,
  sets: Copy[][]
): Prim[] => {
  const sw = numOr(v.connectWeight, 1.5);
  const byColor = new Map<string, string>();
  for (const set of sets) {
    for (const { color, d } of connections(v, ctx, set)) {
      byColor.set(color, (byColor.get(color) ?? "") + d);
    }
  }
  return [...byColor].map(([stroke, d]) => ({ d, stroke, sw, t: "path" }));
};

/** One instance's shapes and lines, from its copies (sets) as placed. */
const instancePrims = (
  v: StudioValues,
  ctx: RenderContext,
  sets: Copy[][]
): Prim[] => {
  const isText = v.shape === "text";
  const texts = isText ? textUnits(v) : null;
  if (isText && !texts) {
    return [];
  }
  // An SVG (svgShape.ts): nothing drawn until one is picked.
  const svg =
    v.shape === "svg" && typeof v.svg === "string" ? svgUnit(v.svg) : null;
  if (v.shape === "svg" && !svg) {
    return [];
  }
  const svgScale = svg ? Math.abs(svg.m[0]) : 1;
  const plain = (UNIT[String(v.shape)] ?? UNIT.square)(numOr(v.sides, 6));
  const unitAt = (index: number) => svg?.d ?? texts?.(index) ?? plain;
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
  // Offset from its point: the shape sits this far out along its own
  // length (its upright), so turning swings it round the point like a fan.
  const offset = numOr(v.offset, 0) / 100;

  const shapeAt = (c: Copy, x: number, y: number, color: string): Prim => {
    const a = Math.cos(c.angle) * c.size;
    const b = Math.sin(c.angle) * c.size;
    const paint = faded(color, c.opacity);
    // Filled and outlined: the outline in the last color, as an ink line.
    const edge = style === "both" ? faded(ink, c.opacity) : paint;
    const mx = c.flip ? -sx : sx;
    const m = [
      a * mx,
      b * mx,
      -b * sy,
      a * sy,
      x - b * offset * sy,
      y + a * offset * sy,
    ];
    return {
      d: unitAt(c.index),
      fill: style === "outline" ? null : paint,
      m: svg ? times(m, svg.m) : m,
      stroke: style === "fill" ? null : edge,
      // Drawn inside the shape's own scale: the weight is divided back out.
      sw: sw / (c.size * svgScale),
      t: "path",
    };
  };

  const solid = (c: Copy): Prim[] => {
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
          mix(c.color, "#000000", shade * (0.4 + (0.6 * layer) / layers))
        )
      );
    }
    return [...back, shapeAt(c, c.x, c.y, c.color)];
  };

  const shapes = v.hideShapes === true ? [] : sets.flat().flatMap(solid);
  const lines = linesOf(v, ctx, sets);
  return v.connectFront === true
    ? [...shapes, ...lines]
    : [...lines, ...shapes];
};

/** One instance's copies, before the others move them. */
const setsOf = (v: StudioValues, ctx: RenderContext) =>
  symmetric(v, ctx, copiesOf(v, ctx));

/**
 * Every instance (shapesInstances.ts), each in its own colors where it has
 * them, its copies moved by the others', drawn in order: the first at the
 * back.
 */
export const shapesOf = (v: StudioValues, ctx: RenderContext): Prim[] => {
  const all = instancesOf(v);
  const ctxs = all.map((iv, i) =>
    i === 0 || typeof iv.colors !== "string" || !iv.colors
      ? ctx
      : {
          ...ctx,
          palette: colorsOf(iv.colors, ctx.palette, ctx.palette.length),
        }
  );
  const sets = all.map((iv, i) => setsOf(iv, ctxs[i] ?? ctx));
  // Moved as one list per instance, then split back into its sets.
  const moved = interact(
    sets.map((s) => s.flat()),
    (String(v.interaction ?? "repel") as Interaction) || "repel",
    numOr(v.interactionStrength, 60)
  );
  return all.flatMap((iv, i) => {
    const own = sets[i] ?? [];
    const flat = moved[i] ?? [];
    let at = 0;
    const placed = own.map((set) => {
      const next = flat.slice(at, at + set.length);
      at += set.length;
      return next;
    });
    return instancePrims(iv, ctxs[i] ?? ctx, placed);
  });
};

export const shapesTool: ImageTool = {
  blurb:
    "One shape repeated along a spiral, ring, line, grid, loops or a rose. Turn, size, spacing, color and fade each change along the copies by their own curve; give them depth, steps and a swing. Goes in as an SVG.",
  draw: (g, v, ctx) => drawPrims(g, shapesOf(v, ctx), ctx, ground(v)),
  // One instance's settings at a time (shapesInstances.ts).
  edit: { view: instanceView, write: instanceWrite },
  id: "shapes",
  kind: "image",
  looks: SHAPES_LOOKS,
  name: "Shapes",
  params: SHAPES_PARAMS,
  render: (v, ctx) => primsDoc(shapesOf(v, ctx), ctx, ground(v)),
  vector: true,
};
