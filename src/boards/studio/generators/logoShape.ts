import { studioPickOf } from "../layouts/studioBackground";
import type { RenderContext, StudioParam, StudioValues } from "../types";
import { contentBox } from "./svgContentBox";

/**
 * A shape for Logo Type, placed beside, above or behind the words: made in
 * another Studio tool (Shapes, most often), picked as that tool's picture
 * ("As you last left it", a saved setting, a look), or an SVG from the board,
 * the brand kit or a file. Sized, moved and turned here. Drawn live, so the
 * logo is one SVG.
 */

const SVG_TEXT = /<svg[\s>]/i;
const VIEWBOX_SEPARATOR = /[\s,]+/;

const svgOf = (v: StudioValues): string =>
  typeof v.shapeSvg === "string" && SVG_TEXT.test(v.shapeSvg) ? v.shapeSvg : "";

const hasShape = (v: StudioValues) =>
  svgOf(v) !== "" || studioPickOf(v.shape) !== null;

/** Width and height set one by one, the drawing stretched to them. */
const setsBox = (v: StudioValues) => v.shapeFit === "set";

const PLACES = [
  { label: "Left of the words", value: "left" },
  { label: "Above the words", value: "above" },
  { label: "Right of the words", value: "right" },
  { label: "Behind the words", value: "behind" },
];

export const LOGO_SHAPE_PARAMS: StudioParam[] = [
  // Either one: picking one empties the other, or the SVG, drawn first,
  // would hide a shape picked after it.
  {
    clears: ["shapeSvg"],
    key: "shape",
    label: "Shape (from another tool)",
    type: "studio",
  },
  {
    clears: ["shape"],
    key: "shapeSvg",
    label: "Or an SVG (board, kit or file)",
    type: "svg",
  },
  {
    default: "left",
    key: "shapePlace",
    label: "Shape goes",
    options: PLACES,
    type: "select",
    when: hasShape,
  },
  {
    default: "fit",
    key: "shapeFit",
    label: "Shape's size",
    options: [
      { label: "Fit what it draws", value: "fit" },
      { label: "Set width and height", value: "set" },
    ],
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
    when: (v) => hasShape(v) && !setsBox(v),
  },
  {
    default: 120,
    key: "shapeWidth",
    label: "Shape width (%)",
    max: 600,
    min: 5,
    type: "range",
    when: (v) => hasShape(v) && setsBox(v),
  },
  {
    default: 120,
    key: "shapeHeight",
    label: "Shape height (%)",
    max: 600,
    min: 5,
    type: "range",
    when: (v) => hasShape(v) && setsBox(v),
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

const UNSAFE_ELEMENTS =
  /<(script|foreignObject|iframe)\b[\s\S]*?<\/\1\s*>|<(script|foreignObject|iframe)\b[^>]*\/>/gi;
const HANDLERS = /\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;
const PROLOG = /<\?xml[\s\S]*?\?>|<!DOCTYPE[\s\S]*?>|<!--[\s\S]*?-->/gi;
const OPEN_TAG = /<svg\b([^>]*)>/i;
const VIEW_BOX = /\bviewBox\s*=\s*["']([^"']+)["']/i;
const WIDTH = /\bwidth\s*=\s*["']([\d.]+)/i;
const HEIGHT = /\bheight\s*=\s*["']([\d.]+)/i;
const sizeAttr = (attrs: string, attr: RegExp) =>
  Number.parseFloat(attrs.match(attr)?.[1] ?? "");

/**
 * An SVG's drawing and the box it is drawn in, ready to nest in the logo:
 * no scripts, no event handlers, no prolog. Without a viewBox its width and
 * height stand in; without those, a square.
 */
export const svgPart = (
  svg: string
): { inner: string; viewBox: string } | null => {
  const clean = svg
    .replace(PROLOG, "")
    .replace(UNSAFE_ELEMENTS, "")
    .replace(HANDLERS, "")
    .trim();
  const open = clean.match(OPEN_TAG);
  if (!open) {
    return null;
  }
  const attrs = open[1] ?? "";
  const w = sizeAttr(attrs, WIDTH);
  const h = sizeAttr(attrs, HEIGHT);
  const viewBox =
    attrs.match(VIEW_BOX)?.[1]?.trim() ||
    (w > 0 && h > 0 ? `0 0 ${w} ${h}` : `0 0 ${CANVAS} ${CANVAS}`);
  const start = (open.index ?? 0) + open[0].length;
  const end = clean.lastIndexOf("</svg>");
  const inner = clean.slice(start, end > start ? end : undefined);
  return { inner, viewBox };
};

/** What the shape draws: the SVG when one is picked, else the tool's. */
const shapeSource = (
  v: StudioValues,
  renderTool: RenderContext["renderTool"]
): { inner: string; viewBox: string } | null => {
  const svg = svgOf(v);
  if (svg) {
    return svgPart(svg);
  }
  const pick = studioPickOf(v.shape);
  const drawn =
    pick && renderTool
      ? renderTool(pick.tool, pick.values, { h: CANVAS, w: CANVAS })
      : null;
  if (!drawn) {
    return null;
  }
  return {
    inner: drawn.trim().replace(SVG_OPEN, "").replace(SVG_CLOSE, ""),
    viewBox: `0 0 ${CANVAS} ${CANVAS}`,
  };
};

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
  const drawn = shapeSource(v, renderTool);
  if (!drawn) {
    return null;
  }
  // The drawing's own box, trimmed to what it draws (a background and
  // empty canvas left out); the whole viewBox when it can't be measured.
  const vb = drawn.viewBox.split(VIEWBOX_SEPARATOR).map(Number);
  const found = contentBox(drawn.inner, drawn.viewBox);
  const content = found ?? {
    height: vb[3] || 1,
    width: vb[2] || 1,
    x: vb[0] || 0,
    y: vb[1] || 0,
  };
  let w: number;
  let h: number;
  if (setsBox(v)) {
    w = (num(v.shapeWidth, 120) / 100) * em;
    h = (num(v.shapeHeight, 120) / 100) * em;
  } else {
    // The size is its longer side; the other follows the drawing.
    const size = (num(v.shapeSize, 120) / 100) * em;
    const long = Math.max(content.width, content.height);
    w = (size * content.width) / long;
    h = (size * content.height) / long;
  }
  const gap = (num(v.gap, 6) / 100) * em;
  const cx = (words.left + words.right) / 2;
  const cy = (words.top + words.bottom) / 2;
  const at: Record<string, [number, number]> = {
    above: [cx - w / 2, words.top - gap - h],
    behind: [cx - w / 2, cy - h / 2],
    left: [words.left - gap - w, cy - h / 2],
    right: [words.right + gap, cy - h / 2],
  };
  const [ax, ay] = at[String(v.shapePlace)] ?? at.left;
  const x = ax + (num(v.shapeX, 0) / 100) * em;
  const y = ay - (num(v.shapeY, 0) / 100) * em;
  const turn = num(v.shapeTurn, 0);
  // A turned box reaches further: its bounds grow to hold every corner.
  const rad = (turn * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const reachX = (w * cos + h * sin) / 2;
  const reachY = (w * sin + h * cos) / 2;
  const mx = x + w / 2;
  const my = y + h / 2;
  const r = (n: number) => n.toFixed(1);
  return {
    box: {
      bottom: my + reachY,
      left: mx - reachX,
      right: mx + reachX,
      top: my - reachY,
    },
    front: v.shapeFront === true,
    svg: `<g transform="rotate(${turn} ${r(mx)} ${r(my)})"><svg x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" viewBox="${content.x} ${content.y} ${content.width} ${content.height}" preserveAspectRatio="${setsBox(v) ? "none" : "xMidYMid meet"}" overflow="visible">${drawn.inner}</svg></g>`,
  };
};
