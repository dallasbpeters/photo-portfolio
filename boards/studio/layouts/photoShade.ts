import { numOr } from "../generators/cellField";
import type { StudioParam, StudioSection, StudioValues } from "../types";
import { rect } from "./layoutKit";
import { shadeOf } from "./layoutParts";
import type { LayoutKit } from "./layoutTool";
import { quietly, raw } from "./tape";

/**
 * The shade over a full-bleed photo, so words read on it: a linear gradient
 * from clear to dense, toward one side. Which side, how far in it reaches,
 * how dense it starts and ends, and its color are settings; left alone it is
 * the layout's own (black, or the Background color when one is picked).
 */

/** The layouts set on a photo that runs to every edge. */
const SHADED = new Set(["photo-full", "magazine"]);
const shaded = (v: StudioValues) => SHADED.has(String(v.layout));

const HEX = /^#[\da-f]{6}$/i;
const NOT_ID = /[^\da-z-]/gi;

const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));

/** Where the shade sits and which way it runs (clear end first). */
const placeOf = (side: string, W: number, H: number, size: number) => {
  if (side === "top") {
    return { box: { h: H * size, w: W, x: 0, y: 0 }, run: [0, 1, 0, 0] };
  }
  if (side === "left") {
    return { box: { h: H, w: W * size, x: 0, y: 0 }, run: [1, 0, 0, 0] };
  }
  if (side === "right") {
    return {
      box: { h: H, w: W * size, x: W * (1 - size), y: 0 },
      run: [0, 0, 1, 0],
    };
  }
  return {
    box: { h: H * size, w: W, x: 0, y: H * (1 - size) },
    run: [0, 0, 0, 1],
  };
};

/** The shade, from the settings; `reach` is the layout's own size (0–1). */
export const photoShade = (k: LayoutKit, reach: number): string => {
  const side = String(k.v.shadeSide || "bottom");
  if (side === "none") {
    return "";
  }
  const size = clamp(numOr(k.v.shadeSize, reach * 100), 5, 100) / 100;
  const from = clamp(numOr(k.v.shadeStart, 0), 0, 100) / 100;
  const to = clamp(numOr(k.v.shadeStrength, 82), 0, 100) / 100;
  const own = String(k.v.shadeColor ?? "");
  const color = HEX.test(own) ? own : shadeOf(k);
  const { box, run } = placeOf(side, k.W, k.H, size);
  const [x1, y1, x2, y2] = run;
  const id = `layout-shade-${side}-${size}-${from}-${to}-${color}`.replace(
    NOT_ID,
    ""
  );
  return raw(
    `<defs><linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${color}" stop-opacity="${from}"/><stop offset="1" stop-color="${color}" stop-opacity="${to}"/></linearGradient></defs>${quietly(() => rect(box.x, box.y, box.w, box.h, `url(#${id})`))}`
  );
};

export const SHADE_SECTION: StudioSection = {
  blurb:
    "The gradient over the photo that lets the words read: the side it darkens toward, how far in it reaches, how dense it starts and ends, and its color.",
  id: "shade",
  open: true,
  title: "Photo shade",
};

export const SHADE_PARAMS: StudioParam[] = [
  {
    default: "bottom",
    key: "shadeSide",
    label: "Darkens toward",
    options: [
      { label: "Bottom", value: "bottom" },
      { label: "Top", value: "top" },
      { label: "Left", value: "left" },
      { label: "Right", value: "right" },
      { label: "No shade", value: "none" },
    ],
    section: "shade",
    type: "select",
    when: shaded,
  },
  {
    default: 60,
    key: "shadeSize",
    label: "Reaches in (%)",
    max: 100,
    min: 5,
    section: "shade",
    step: 5,
    type: "range",
    when: (v) => shaded(v) && v.shadeSide !== "none",
  },
  {
    default: 0,
    key: "shadeStart",
    label: "Starts at (% dense)",
    max: 100,
    min: 0,
    section: "shade",
    step: 5,
    type: "range",
    when: (v) => shaded(v) && v.shadeSide !== "none",
  },
  {
    default: 82,
    key: "shadeStrength",
    label: "Ends at (% dense)",
    max: 100,
    min: 0,
    section: "shade",
    step: 5,
    type: "range",
    when: (v) => shaded(v) && v.shadeSide !== "none",
  },
  {
    auto: (v) =>
      typeof v.bgColor === "string" && HEX.test(v.bgColor)
        ? v.bgColor
        : "#000000",
    default: "",
    key: "shadeColor",
    label: "Shade color",
    section: "shade",
    type: "color",
    when: (v) => shaded(v) && v.shadeSide !== "none",
  },
];
