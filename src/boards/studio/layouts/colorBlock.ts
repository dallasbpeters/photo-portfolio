import { numOr } from "../generators/cellField";
import { rgb } from "../generators/recolor";
import type { StudioParam, StudioSection, StudioValues } from "../types";
import type { NamedColor } from "./brandCopy";
import { gridCells, spansOf } from "./colorGrid";
import { type Box, guideColors, inkOn } from "./guideParts";
import { rect, setText } from "./layoutKit";
import type { LayoutKit } from "./layoutTool";

/**
 * A brand's colors as one block of color: the brand board's swatches and the
 * guideline color page. Swatches always touch and run to the box's edges;
 * the Colors settings choose which colors, how they are laid out (a grid,
 * rows or columns), how many columns a grid has, and what each is labelled.
 */

/** The most colors a page lists: more and a swatch is too small to label. */
export const MAX_SHOWN = 24;
const HEX = /^#[\da-f]{3,8}$/i;

export type ColorArrangement = "columns" | "grid" | "rows";
type Labels = "hex" | "none" | "values";

/** The colors shown: the ones picked for the page, or the kit's, named. */
export const shownColors = (k: LayoutKit): NamedColor[] => {
  const kit = guideColors(k);
  const picked = String(k.v.swatches ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter((c) => HEX.test(c));
  if (picked.length === 0) {
    return kit.slice(0, MAX_SHOWN);
  }
  return picked.slice(0, MAX_SHOWN).map((value) => ({
    name:
      kit.find((c) => c.value.toLowerCase() === value.toLowerCase())?.name ??
      value.toUpperCase(),
    value,
  }));
};

const arrangementOf = (
  v: StudioValues,
  own: ColorArrangement
): ColorArrangement =>
  v.colorLayout === "grid" ||
  v.colorLayout === "rows" ||
  v.colorLayout === "columns"
    ? v.colorLayout
    : own;

/** How many columns make the cells nearest to square in a box. */
const squarest = (n: number, box: Box) =>
  Math.min(n, Math.max(1, Math.round(Math.sqrt((n * box.w) / box.h))));

/**
 * How every swatch in a block is labelled, decided once from the smallest
 * cell so all of them match: the name above the hex and RGB ("full"), the
 * name above the hex ("pair"), or one line ("line"); and the text's scale.
 */
interface LabelFit {
  mode: "full" | "line" | "pair";
  pad: number;
  scale: number;
}

const NAME = 2.8;
const VALUE = 2.1;

const labelFitOf = (
  k: LayoutKit,
  cells: Box[],
  labels: Labels,
  padding: number
): LabelFit => {
  const h = Math.min(...cells.map((c) => c.h));
  const w = Math.min(...cells.map((c) => c.w));
  const pad =
    padding > 0 ? padding : Math.max(k.u * 1.6, Math.min(w, h) * 0.07);
  const room = h - pad * 2;
  const name = k.u * NAME;
  const value = k.u * VALUE;
  if (labels === "values" && room >= name * 1.1 + k.u + value * 2.6) {
    return { mode: "full", pad, scale: 1 };
  }
  if (labels === "values" && room >= name * 1.1 + value * 1.4) {
    return { mode: "pair", pad, scale: 1 };
  }
  // One line, the text shrunk to fit the shortest cell if it must.
  return {
    mode: "line",
    pad: Math.min(pad, h * 0.3),
    scale: Math.min(1, (h * 0.5) / name),
  };
};

/** The words on a swatch, as the block's label fit says. */
const label = (
  k: LayoutKit,
  color: NamedColor,
  cell: Box,
  labels: Labels,
  fit: LabelFit
): string => {
  if (labels === "none") {
    return "";
  }
  const on = inkOn(color.value);
  const { pad } = fit;
  const w = Math.max(0, cell.w - pad * 2);
  const x = cell.x + pad;
  const hex = color.value.toUpperCase();
  const name = k.u * NAME * fit.scale;
  const value = k.u * VALUE * fit.scale;
  const at = { fill: on, maxLines: 1, w, x };
  if (fit.mode === "line") {
    // The name and hex together when the label says both; the hex alone
    // otherwise. Set at the value size, centred in the cell's height.
    const words = labels === "values" ? `${color.name}  ${hex}` : hex;
    return setText(k.body, words, {
      ...at,
      size: value * 1.2,
      track: 0.04,
      y: cell.y + (cell.h - value * 1.2) / 2,
    }).svg;
  }
  const top = setText(k.body, color.name, {
    ...at,
    lead: 1.1,
    size: name,
    y: cell.y + pad,
  });
  const [r = 0, g = 0, b = 0] = rgb(color.value);
  const lines = fit.mode === "full" ? `${hex}\nRGB ${r} ${g} ${b}` : hex;
  const values = setText(k.body, lines, {
    ...at,
    lead: 1.3,
    maxLines: 2,
    size: value,
    track: 0.04,
    y:
      fit.mode === "full"
        ? cell.y + cell.h - pad - value * 2.4
        : cell.y + pad + name * 1.1 + value * 0.2,
  });
  return top.svg + values.svg;
};

/**
 * The colors filling the box, laid out as the settings say, with `own` the
 * layout's arrangement when they say nothing.
 */
export const colorBlock = (
  k: LayoutKit,
  box: Box,
  own: ColorArrangement
): string => {
  const colors = shownColors(k);
  const n = colors.length;
  if (!n || box.w <= 0 || box.h <= 0) {
    return n ? "" : rect(box.x, box.y, box.w, box.h, k.c.muted);
  }
  const arrangement = arrangementOf(k.v, own);
  const asked = Math.round(numOr(k.v.colorColumns, 0));
  let cols = asked > 0 ? Math.min(asked, n) : squarest(n, box);
  if (arrangement === "rows") {
    cols = 1;
  } else if (arrangement === "columns") {
    cols = n;
  }
  const labels: Labels =
    k.v.colorLabels === "hex" || k.v.colorLabels === "none"
      ? k.v.colorLabels
      : "values";
  const { v } = k;
  // Settings in tenths of a unit (u), like the Style section's.
  const tenths = (key: string) => (Math.max(0, numOr(v[key], 0)) * k.u) / 10;
  const gap = tenths("colorGap");
  const radius = tenths("colorRadius");
  const padding = tenths("colorPad");
  const inset = (k.m * Math.max(0, numOr(v.colorInset, 0))) / 100;
  const area = {
    h: box.h - inset * 2,
    w: box.w - inset * 2,
    x: box.x + inset,
    y: box.y + inset,
  };
  const spans = spansOf(v.colorSpans, n, cols);
  const cells = gridCells(area, cols, spans, gap);
  // Touching square swatches go a hair over the next, so no seam shows.
  const seam = gap === 0 && radius === 0 ? 1 : 0;
  const fit = labelFitOf(k, cells, labels, padding);
  return colors
    .map((color, i) => {
      const cell = cells[i] as Box;
      const fill = rect(
        cell.x,
        cell.y,
        cell.w + (cell.x + cell.w < area.x + area.w - 1 ? seam : 0),
        cell.h + (cell.y + cell.h < area.y + area.h - 1 ? seam : 0),
        color.value,
        Math.min(radius, cell.w / 2, cell.h / 2)
      );
      return fill + label(k, color, cell, labels, fit);
    })
    .join("");
};

/** A Colors setting measured in tenths of a unit (u), 0 for none. */
const tenthsParam = (
  key: string,
  title: string,
  max: number,
  when: (v: StudioValues) => boolean
): StudioParam => ({
  default: 0,
  key,
  label: title,
  max,
  min: 0,
  section: "colors",
  type: "range",
  when,
});

/** The Colors section, for the layouts that show the palette. */
export const COLORS_SECTION: StudioSection = {
  blurb:
    "Which colors the page shows and where; a grid, rows or columns, with gaps, corners, padding and column spans; and what each swatch says.",
  id: "colors",
  open: true,
  title: "Colors",
};

/**
 * The Colors settings, shown while `when` holds (a page with swatches);
 * `own` is that page's arrangement when the Layout setting is left alone.
 */
export const colorParams = (
  when: (v: StudioValues) => boolean,
  own: ColorArrangement
): StudioParam[] => [
  {
    count: MAX_SHOWN,
    key: "swatches",
    label: "Colors shown",
    max: MAX_SHOWN,
    section: "colors",
    shown: true,
    type: "colors",
    when,
  },
  {
    default: "",
    key: "colorLayout",
    label: "Layout",
    options: [
      { label: "The page's own", value: "" },
      { label: "Grid", value: "grid" },
      { label: "Rows (bands)", value: "rows" },
      { label: "Columns (bars)", value: "columns" },
    ],
    section: "colors",
    type: "select",
    when,
  },
  {
    default: 0,
    key: "colorColumns",
    label: "Grid columns (0 fits them)",
    max: 8,
    min: 0,
    section: "colors",
    type: "range",
    // Only while the colors are a grid: rows and columns have no columns to set.
    when: (v) => when(v) && arrangementOf(v, own) === "grid",
  },
  {
    default: "",
    key: "colorSpans",
    label: "Column spans, in order (e.g. 2 1 1 2)",
    maxLength: 120,
    placeholder: () => "1 each",
    section: "colors",
    type: "text",
    when: (v) => when(v) && arrangementOf(v, own) === "grid",
  },
  tenthsParam("colorGap", "Gap between swatches", 60, when),
  tenthsParam("colorRadius", "Swatch corners", 60, when),
  tenthsParam("colorPad", "Swatch padding (0 sizes it)", 80, when),
  {
    default: 0,
    key: "colorInset",
    label: "Inset from the edges (% of margin)",
    max: 200,
    min: 0,
    section: "colors",
    step: 5,
    type: "range",
    when,
  },
  {
    default: "values",
    key: "colorLabels",
    label: "Labels",
    options: [
      { label: "Name and values", value: "values" },
      { label: "Hex only", value: "hex" },
      { label: "None", value: "none" },
    ],
    section: "colors",
    type: "select",
    when,
  },
];
