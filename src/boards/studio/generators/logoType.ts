import type { Font } from "opentype.js";
import type { ImageTool, StudioParam, StudioValues } from "../types";
import { outlineFontFor, textWidth } from "./vectorType";

/**
 * A wordmark set in real type: a word held in square brackets, then the
 * rest of the name ("[via]skai"), each part in its own typeface and weight.
 * Every letter goes in as an outline, so the logo is one SVG that draws the
 * same anywhere. Try the name in a new typeface, then save it to the kit as
 * one of its logos (KitLogoButton.tsx).
 */

const EM = 100;
const DEFAULT_FACE = "DM Sans";

const WEIGHTS = [
  { label: "Regular", value: "400" },
  { label: "Medium", value: "500" },
  { label: "Semibold", value: "600" },
  { label: "Bold", value: "700" },
  { label: "Black", value: "900" },
];

const PARAMS: StudioParam[] = [
  { default: "via", key: "lead", label: "In the brackets", type: "text" },
  { default: "skai", key: "rest", label: "After them", type: "text" },
  {
    brandRole: "head",
    default: "",
    key: "leadFont",
    label: "Bracketed word typeface",
    type: "font",
  },
  {
    default: "600",
    key: "leadWeight",
    label: "Bracketed word weight",
    options: WEIGHTS,
    type: "select",
  },
  {
    brandRole: "head",
    default: "",
    key: "restFont",
    label: "Second word typeface",
    type: "font",
  },
  {
    default: "400",
    key: "restWeight",
    label: "Second word weight",
    options: WEIGHTS,
    type: "select",
  },
  { default: true, key: "brackets", label: "Brackets", type: "checkbox" },
  {
    default: 9,
    key: "bracketWeight",
    label: "Bracket thickness",
    max: 20,
    min: 2,
    type: "range",
    when: (v) => v.brackets !== false,
  },
  {
    default: 6,
    key: "gap",
    label: "Space before the second word",
    max: 60,
    min: -10,
    type: "range",
  },
  {
    auto: (_v, palette, brand) => brand?.accent ?? palette[0] ?? "#00ab8c",
    default: "",
    key: "bracketColor",
    label: "Bracket color",
    type: "color",
    when: (v) => v.brackets !== false,
  },
  {
    auto: (_v, palette, brand) => brand?.ink ?? palette.at(-2) ?? "#020402",
    default: "",
    key: "ink",
    label: "Word color",
    type: "color",
  },
  {
    auto: (_v, palette, brand) => brand?.ink ?? palette.at(-2) ?? "#020402",
    default: "",
    key: "restInk",
    label: "Second word color",
    type: "color",
  },
  { default: false, key: "ground", label: "Background", type: "checkbox" },
  {
    default: "#ffffff",
    key: "groundColor",
    label: "Background color",
    type: "color",
    when: (v) => v.ground === true,
  },
];

const num = (value: unknown, or: number) =>
  Number.isFinite(Number(value)) ? Number(value) : or;

const color = (value: unknown, or: string) =>
  typeof value === "string" && value ? value : or;

/** A face for a part: its own pick, else the brand's headline face. */
const faceOf = (
  pick: unknown,
  brandFace: string | null | undefined,
  weight: unknown
): Font | null =>
  outlineFontFor(String(pick || brandFace || DEFAULT_FACE), num(weight, 400));

/** One square bracket as a filled outline, opening right or left. */
const bracket = (
  x: number,
  top: number,
  bottom: number,
  t: number,
  opens: "left" | "right"
) => {
  const arm = t * 2.4;
  const bar = opens === "right" ? x : x + arm - t;
  return [
    `M${bar},${top}h${t}v${bottom - top}h${-t}z`,
    `M${x},${top}h${arm}v${t}h${-arm}z`,
    `M${x},${bottom - t}h${arm}v${t}h${-arm}z`,
  ].join("");
};

interface Set {
  d: string;
  width: number;
  /** Its ink's top and bottom, from the letters themselves. */
  y1: number;
  y2: number;
}

const setIn = (font: Font, text: string, x: number): Set => {
  const path = font.getPath(text, x, 0, EM);
  const box = path.getBoundingBox();
  return {
    d: path.toPathData(2),
    width: textWidth(font, text, EM),
    y1: box.y1,
    y2: box.y2,
  };
};

/** The wordmark's paths and its bounds, at EM. Null while a face loads. */
const wordmark = (v: StudioValues, headFont?: string | null) => {
  const leadFace = faceOf(v.leadFont, headFont, v.leadWeight);
  const restFace = faceOf(v.restFont, headFont, v.restWeight);
  if (!(leadFace && restFace)) {
    return null;
  }
  const lead = String(v.lead ?? "");
  const rest = String(v.rest ?? "");
  const withBrackets = v.brackets !== false && lead !== "";
  const t = (num(v.bracketWeight, 9) / 100) * EM;
  const pad = EM * 0.06;
  const bracketW = withBrackets ? t * 2.4 : 0;
  const leadSet = setIn(leadFace, lead, withBrackets ? bracketW + pad : 0);
  const leadEnd =
    (withBrackets ? bracketW + pad : 0) +
    leadSet.width +
    (withBrackets ? pad + bracketW : 0);
  const restSet = setIn(restFace, rest, leadEnd + (num(v.gap, 6) / 100) * EM);
  // The brackets reach a little past the letters, top and bottom.
  const top = Math.min(leadSet.y1, -EM * 0.72) - EM * 0.12;
  const bottom = Math.max(leadSet.y2, EM * 0.05) + EM * 0.12;
  const brackets = withBrackets
    ? bracket(0, top, bottom, t, "right") +
      bracket(leadEnd - bracketW, top, bottom, t, "left")
    : "";
  return {
    bottom: Math.max(bottom, restSet.y2),
    brackets,
    lead: leadSet.d,
    rest: restSet.d,
    right: Math.max(leadEnd, leadEnd + restSet.width),
    top: Math.min(top, restSet.y1),
  };
};

export const logoTypeTool: ImageTool = {
  blurb:
    "A wordmark in real type: a word in square brackets, then the rest of the name, each in its own typeface. Try a new face, then save it to the brand kit as a logo.",
  id: "logo-type",
  kind: "image",
  name: "Logo Type",
  params: PARAMS,
  render: (v, ctx) => {
    const { height, width } = ctx;
    const mark = wordmark(v, ctx.brand?.headFont);
    const ground =
      v.ground === true
        ? `<rect width="100%" height="100%" fill="${color(v.groundColor, "#ffffff")}"/>`
        : "";
    if (!mark) {
      // A face is still loading; the preview redraws when it arrives.
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${ground}</svg>`;
    }
    const margin = EM * 0.25;
    const x = -margin;
    const y = mark.top - margin;
    const w = mark.right + margin * 2;
    const h = mark.bottom - mark.top + margin * 2;
    const ink = color(v.ink, ctx.palette.at(-2) ?? "#020402");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" preserveAspectRatio="xMidYMid meet" role="img"><title>${String(v.lead ?? "")}${String(v.rest ?? "")}</title>${ground ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color(v.groundColor, "#ffffff")}"/>` : ""}<path d="${mark.brackets}" fill="${color(v.bracketColor, ctx.palette[0] ?? "#00ab8c")}"/><path d="${mark.lead}" fill="${ink}"/><path d="${mark.rest}" fill="${color(v.restInk, ink)}"/></svg>`;
  },
  vector: true,
};
