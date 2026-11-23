import { pick, r2, rng } from "../rng";
import type { ImageTool, RenderContext, StudioValues } from "../types";
import { numOr } from "./cellField";
import { colourParams, groundOf, groundParams, isOneOf } from "./patternCommon";
import { drawPrims, type Prim, primsDoc } from "./prims";

/**
 * Packing: circles fitted into the piece without touching, each as large as
 * the room where it lands allows, up to a largest size — so big ones settle
 * first and small ones fill the gaps. Drawn as discs, rings, nested rings or
 * squares. A spatial grid keeps the fitting quick enough for a live preview.
 */

const BG = "#f4efe6";
const ground = groundOf(BG);

interface Circle {
  r: number;
  x: number;
  y: number;
}

/** Circles, packed. Deterministic for a seed. */
export const packCircles = (v: StudioValues, ctx: RenderContext): Circle[] => {
  const unit = Math.min(ctx.width, ctx.height) / 100;
  const maxR = Math.max(1, numOr(v.largest, 18) * unit);
  const minR = Math.max(0.5, Math.min(maxR, numOr(v.smallest, 1.5) * unit));
  const gap = numOr(v.gap, 1) * unit * 0.5;
  const goal = Math.max(1, Math.round(numOr(v.count, 600)));
  const inside = v.inside !== false;
  const rand = rng(Number(v.seed) || 1);
  // Buckets the size of the largest circle: a new one only meets neighbours.
  const bucket = (maxR + gap) * 2;
  const cols = Math.ceil(ctx.width / bucket) + 1;
  const grid = new Map<number, Circle[]>();
  const keyOf = (x: number, y: number) =>
    Math.floor(y / bucket) * cols + Math.floor(x / bucket);
  const room = (x: number, y: number) => {
    let free = inside
      ? Math.min(maxR, x, y, ctx.width - x, ctx.height - y) - gap
      : maxR;
    const bx = Math.floor(x / bucket);
    const by = Math.floor(y / bucket);
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        for (const c of grid.get((by + dy) * cols + bx + dx) ?? []) {
          free = Math.min(free, Math.hypot(c.x - x, c.y - y) - c.r - gap);
          if (free < minR) {
            return free;
          }
        }
      }
    }
    return free;
  };
  const out: Circle[] = [];
  for (let tries = 0; tries < goal * 40 && out.length < goal; tries += 1) {
    const x = rand() * ctx.width;
    const y = rand() * ctx.height;
    const r = room(x, y);
    if (r >= minR) {
      const circle = { r, x, y };
      out.push(circle);
      const key = keyOf(x, y);
      const list = grid.get(key);
      if (list) {
        list.push(circle);
      } else {
        grid.set(key, [circle]);
      }
    }
  }
  return out;
};

const ringPath = (c: Circle, r: number) =>
  `M${r2(c.x - r)} ${r2(c.y)}a${r2(r)} ${r2(r)} 0 1 0 ${r2(r * 2)} 0a${r2(r)} ${r2(r)} 0 1 0 ${r2(-r * 2)} 0Z`;

const shapesOf = (v: StudioValues, ctx: RenderContext): Prim[] => {
  const circles = packCircles(v, ctx);
  const shape = String(v.shape || "discs");
  const rand = rng((Number(v.seed) || 1) + 7);
  const sw = numOr(v.weight, 2);
  const colourOf = () =>
    pick(ctx.palette, Math.floor(rand() * ctx.palette.length));
  return circles.flatMap((c): Prim[] => {
    const colour = colourOf();
    if (shape === "rings") {
      return [
        {
          d: ringPath(c, Math.max(0.1, c.r - sw / 2)),
          stroke: colour,
          sw,
          t: "path",
        },
      ];
    }
    if (shape === "nested") {
      const step = Math.max(sw * 2, c.r / 4);
      const rings: Prim[] = [];
      for (let r = c.r - sw / 2; r > sw / 2; r -= step) {
        rings.push({ d: ringPath(c, r), stroke: colour, sw, t: "path" });
      }
      return rings;
    }
    if (shape === "squares") {
      const h = c.r / Math.SQRT2;
      return [
        {
          fill: colour,
          pts: [
            c.x - h,
            c.y - h,
            c.x + h,
            c.y - h,
            c.x + h,
            c.y + h,
            c.x - h,
            c.y + h,
          ],
          t: "poly",
        },
      ];
    }
    return [{ fill: colour, r: c.r, t: "circle", x: c.x, y: c.y }];
  });
};

export const packingTool: ImageTool = {
  blurb:
    "Circles fitted together without touching, big ones first and small ones in the gaps: discs, rings, nested rings or squares. Goes in as an SVG.",
  draw: (g, v, ctx) => drawPrims(g, shapesOf(v, ctx), ctx, ground(v)),
  id: "packing",
  kind: "image",
  looks: [
    { name: "Discs", values: {} },
    { name: "Rings", values: { gap: 1.5, shape: "rings", weight: 2 } },
    {
      name: "Nested rings",
      values: { largest: 25, shape: "nested", weight: 1.5 },
    },
    { name: "Even bubbles", values: { count: 900, largest: 4, smallest: 3 } },
    { name: "Squares", values: { gap: 2, shape: "squares" } },
  ],
  name: "Packing",
  params: [
    {
      default: "discs",
      key: "shape",
      label: "Drawn as",
      options: [
        { label: "Discs", value: "discs" },
        { label: "Rings", value: "rings" },
        { label: "Nested rings", value: "nested" },
        { label: "Squares", value: "squares" },
      ],
      type: "select",
    },
    {
      default: 600,
      key: "count",
      label: "How many (at most)",
      max: 3000,
      min: 10,
      step: 10,
      type: "range",
    },
    {
      default: 18,
      key: "largest",
      label: "Largest (% of the short side)",
      max: 50,
      min: 1,
      step: 0.5,
      type: "range",
    },
    {
      default: 1.5,
      key: "smallest",
      label: "Smallest (% of the short side)",
      max: 20,
      min: 0.25,
      step: 0.25,
      type: "range",
    },
    {
      default: 1,
      key: "gap",
      label: "Gap",
      max: 10,
      min: 0,
      step: 0.25,
      type: "range",
    },
    {
      default: 2,
      key: "weight",
      label: "Line weight",
      max: 12,
      min: 0.25,
      step: 0.25,
      type: "range",
      when: isOneOf("shape", "discs", "rings", "nested"),
    },
    {
      default: true,
      key: "inside",
      label: "Keep inside the edges",
      type: "checkbox",
    },
    ...colourParams(4, "Colours"),
    ...groundParams(BG),
  ],
  render: (v, ctx) => primsDoc(shapesOf(v, ctx), ctx, ground(v)),
  vector: true,
};
