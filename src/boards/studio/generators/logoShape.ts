import { studioPickOf } from "../layouts/studioBackground";
import type { RenderContext, StudioParam, StudioValues } from "../types";

/**
 * A shape for Logo Type, made in another Studio tool (Shapes, most often)
 * and placed beside, above or behind the words: picked in Logo Type as that
 * tool's picture ("As you last left it", a saved setting, a look), then
 * sized, moved and turned here. Drawn live, so the logo is one SVG.
 */

const hasShape = (v: StudioValues) => studioPickOf(v.shape) !== null;

const PLACES = [
  { label: "Left of the words", value: "left" },
  { label: "Above the words", value: "above" },
  { label: "Right of the words", value: "right" },
  { label: "Behind the words", value: "behind" },
];

export const LOGO_SHAPE_PARAMS: StudioParam[] = [
  { key: "shape", label: "Shape (from another tool)", type: "studio" },
  {
    default: "left",
    key: "shapePlace",
    label: "Shape goes",
    options: PLACES,
    type: "select",
    when: hasShape,
  },
  {
    default: 120,
    key: "shapeSize",
    label: "Shape size (%)",
    max: 400,
    min: 10,
    type: "range",
    when: hasShape,
  },
  {
    default: 0,
    key: "shapeX",
    label: "Shape left / right",
    max: 300,
    min: -300,
    type: "range",
    when: hasShape,
  },
  {
    default: 0,
    key: "shapeY",
    label: "Shape up / down",
    max: 300,
    min: -300,
    type: "range",
    when: hasShape,
  },
  {
    default: 0,
    key: "shapeTurn",
    label: "Shape rotation (°)",
    max: 180,
    min: -180,
    type: "range",
    when: hasShape,
  },
  {
    default: false,
    key: "shapeFront",
    label: "Shape in front of the words",
    type: "checkbox",
    when: hasShape,
  },
];

/** The canvas the picked tool is drawn on, then scaled to the shape's size. */
const CANVAS = 1000;
const SVG_OPEN = /^<svg\b[^>]*>/;
const SVG_CLOSE = /<\/svg>\s*$/;

const num = (value: unknown, or: number) =>
  Number.isFinite(Number(value)) ? Number(value) : or;

export interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

export interface PlacedShape {
  box: Box;
  front: boolean;
  svg: string;
}

/**
 * The picked shape, placed against the words' box (in the logo's units,
 * where the type is `em` tall), or null when there is none or no tool can
 * draw it here.
 */
export const placeShape = (
  v: StudioValues,
  words: Box,
  em: number,
  renderTool: RenderContext["renderTool"]
): PlacedShape | null => {
  const pick = studioPickOf(v.shape);
  if (!(pick && renderTool)) {
    return null;
  }
  const drawn = renderTool(pick.tool, pick.values, { h: CANVAS, w: CANVAS });
  if (!drawn) {
    return null;
  }
  const size = (num(v.shapeSize, 120) / 100) * em;
  const gap = (num(v.gap, 6) / 100) * em;
  const cx = (words.left + words.right) / 2;
  const cy = (words.top + words.bottom) / 2;
  const at: Record<string, [number, number]> = {
    above: [cx - size / 2, words.top - gap - size],
    behind: [cx - size / 2, cy - size / 2],
    left: [words.left - gap - size, cy - size / 2],
    right: [words.right + gap, cy - size / 2],
  };
  const [ax, ay] = at[String(v.shapePlace)] ?? at.left;
  const x = ax + (num(v.shapeX, 0) / 100) * em;
  const y = ay - (num(v.shapeY, 0) / 100) * em;
  const turn = num(v.shapeTurn, 0);
  // A turned square reaches further: its box grows to hold every corner.
  const rad = (turn * Math.PI) / 180;
  const reach =
    (size * (Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad)))) / 2;
  const mx = x + size / 2;
  const my = y + size / 2;
  const inner = drawn.trim().replace(SVG_OPEN, "").replace(SVG_CLOSE, "");
  const r = (n: number) => n.toFixed(1);
  return {
    box: {
      bottom: my + reach,
      left: mx - reach,
      right: mx + reach,
      top: my - reach,
    },
    front: v.shapeFront === true,
    svg: `<g transform="rotate(${turn} ${r(mx)} ${r(my)})"><svg x="${r(x)}" y="${r(y)}" width="${r(size)}" height="${r(size)}" viewBox="0 0 ${CANVAS} ${CANVAS}" overflow="visible">${inner}</svg></g>`,
  };
};
