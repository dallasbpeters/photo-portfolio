import { numOr } from "../generators/cellField";
import { rgb } from "../generators/recolor";
import type { StudioParam, StudioSection, StudioValues } from "../types";
import type { NamedColor } from "./brandCopy";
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

/** Each color's cell: the grid's last row widens its cells to close it. */
const cellsOf = (n: number, box: Box, cols: number): Box[] => {
  const rows = Math.ceil(n / cols);
  const h = box.h / rows;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    const w = box.w / inRow;
    return { h, w, x: box.x + (i - row * cols) * w, y: box.y + row * h };
  });
};

/** The words on a swatch: its name and values, its hex, or nothing. */
const label = (
  k: LayoutKit,
  color: NamedColor,
  cell: Box,
  labels: Labels,
  flat: boolean
): string => {
  if (labels === "none") {
    return "";
  }
  const on = inkOn(color.value);
  const short = Math.min(cell.w, cell.h);
  const pad = Math.max(k.u * 1.6, short * 0.07);
  const hex = color.value.toUpperCase();
  // A band too thin for two lines: one line, the name left, the hex right.
  if (flat) {
    const size = Math.min(k.u * 2.6, cell.h * 0.42);
    const at = { fill: on, maxLines: 1, size, track: 0.04 };
    const y = cell.y + (cell.h - size) / 2;
    const half = cell.w / 2 - pad;
    const left = labels === "values" ? color.name : hex;
    const right = labels === "values" ? hex : "";
    return (
      setText(k.body, left, { ...at, w: half, x: cell.x + pad, y }).svg +
      setText(k.body, right, {
        ...at,
        align: "right",
        w: half,
        x: cell.x + cell.w / 2,
        y,
      }).svg
    );
  }
  const w = cell.w - pad * 2;
  const valueSize = k.u * 2.1;
  const [r = 0, g = 0, b = 0] = rgb(color.value);
  const values = setText(
    k.body,
    labels === "values" ? `${hex}\nRGB ${r} ${g} ${b}` : hex,
    {
      fill: on,
      lead: 1.3,
      size: valueSize,
      track: 0.04,
      w,
      x: cell.x + pad,
      y: cell.y + cell.h - pad - valueSize * (labels === "values" ? 2.4 : 1.2),
    }
  );
  if (labels !== "values") {
    return values.svg;
  }
  const name = setText(k.body, color.name, {
    fill: on,
    lead: 1.1,
    maxLines: 2,
    size: k.u * 2.8,
    w,
    x: cell.x + pad,
    y: cell.y + pad,
  });
  return name.svg + values.svg;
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
  const cells = cellsOf(n, box, cols);
  const rows = Math.ceil(n / cols);
  return colors
    .map((color, i) => {
      const cell = cells[i] as Box;
      const flat = cols === 1 && cell.h < k.u * 9;
      // A hair over the next cell, so no seam of ground shows between them.
      const fill = rect(
        cell.x,
        cell.y,
        cell.w + (cell.x + cell.w < box.x + box.w - 1 ? 1 : 0),
        cell.h + (Math.floor(i / cols) < rows - 1 ? 1 : 0),
        color.value
      );
      return fill + label(k, color, cell, labels, flat);
    })
    .join("");
};

/** The Colors section, for the layouts that show the palette. */
export const COLORS_SECTION: StudioSection = {
  blurb:
    "Which colors the page shows, laid out as a grid, rows or columns, and what each swatch says.",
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
