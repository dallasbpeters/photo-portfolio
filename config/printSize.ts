import { type AdSize, PRINT_DPI, sizeFromTitle } from "./adLayout.ts";

/**
 * Print sizes in inches, for a frame that will be printed.
 *
 * A print size is an ordinary ad size in the "Print" group, so everything that
 * already reads a frame's size from its title (resize, copy, reset scale, the
 * 2× download) works on it unchanged and nothing new is stored: the title
 * "Print · 8×10 in · 2400×3000" carries both the inches and the pixels, and the
 * pixels divided by the inches give the DPI.
 *
 * Sizes typed by hand travel as an id ("print-in:8x10@300") so they can go
 * through the same fitFrame call as the fixed ad sizes.
 */

export interface PrintSpec {
  dpi: number;
  /** Height in inches. */
  h: number;
  /** Width in inches. */
  w: number;
}

export interface PrintPreset {
  h: number;
  label: string;
  w: number;
}

/**
 * Common photo and poster sizes, then UK paper, then envelopes, portrait;
 * the panel swaps for landscape.
 */
export const PRINT_PRESETS: PrintPreset[] = [
  { h: 6, label: "4×6", w: 4 },
  { h: 7, label: "5×7", w: 5 },
  { h: 10, label: "8×10", w: 8 },
  { h: 11, label: "Letter", w: 8.5 },
  { h: 14, label: "11×14", w: 11 },
  { h: 17, label: "11×17", w: 11 },
  { h: 16, label: "12×16", w: 12 },
  { h: 18, label: "12×18", w: 12 },
  { h: 20, label: "16×20", w: 16 },
  { h: 24, label: "18×24", w: 18 },
  { h: 30, label: "20×30", w: 20 },
  { h: 36, label: "24×36", w: 24 },
  // UK and European paper, in inches to two places (mm ÷ 25.4).
  { h: 3.35, label: "UK card", w: 2.17 },
  { h: 5.83, label: "A6", w: 4.13 },
  { h: 8.27, label: "DL", w: 3.9 },
  { h: 8.27, label: "A5", w: 5.83 },
  { h: 11.69, label: "A4", w: 8.27 },
  { h: 16.54, label: "A3", w: 11.69 },
  // Envelopes: DL (110 × 220 mm), US #10 (4⅛ × 9½ in) and C5 (162 × 229 mm).
  { h: 8.66, label: "DL envelope", w: 4.33 },
  { h: 9.5, label: "#10 envelope", w: 4.13 },
  { h: 9.02, label: "C5 envelope", w: 6.38 },
];

export const DPI_CHOICES = [300, 240, 150, 72] as const;

export const MIN_INCHES = 0.5;
export const MAX_INCHES = 120;
const MIN_DPI = 36;
const MAX_DPI = 1200;
/** Past this a frame is too big to draw or download. */
const MAX_PIXELS = 30_000;

const ID = /^print-in:(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)@(\d+)$/;
const INCHES_IN_TITLE = /(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)\s*in\b/;

/** 8 → "8", 8.5 → "8.5", 8.333 → "8.33". */
export const formatInches = (value: number): string =>
  String(Math.round(value * 100) / 100);

/** Why a size can't be printed, or null when it can. */
export const printSizeProblem = (spec: PrintSpec): string | null => {
  const { dpi, h, w } = spec;
  if (!(Number.isFinite(w) && Number.isFinite(h) && Number.isFinite(dpi))) {
    return "Enter a width, height and DPI.";
  }
  if (w < MIN_INCHES || h < MIN_INCHES) {
    return `At least ${MIN_INCHES} in on each side.`;
  }
  if (w > MAX_INCHES || h > MAX_INCHES) {
    return `At most ${MAX_INCHES} in on each side.`;
  }
  if (dpi < MIN_DPI || dpi > MAX_DPI) {
    return `DPI between ${MIN_DPI} and ${MAX_DPI}.`;
  }
  if (Math.max(w, h) * dpi > MAX_PIXELS) {
    return `Too many pixels at ${dpi} DPI; lower the DPI.`;
  }
  return null;
};

export const printSizeId = ({ dpi, h, w }: PrintSpec): string =>
  `print-in:${formatInches(w)}x${formatInches(h)}@${Math.round(dpi)}`;

/** The ad size a print size id stands for, or null for any other id. */
export const printAdSize = (id: string): AdSize | null => {
  const match = ID.exec(id);
  if (!match) {
    return null;
  }
  const spec = {
    dpi: Number(match[3]),
    h: Number(match[2]),
    w: Number(match[1]),
  };
  if (printSizeProblem(spec)) {
    return null;
  }
  return {
    group: "Print",
    h: Math.round(spec.h * spec.dpi),
    id,
    label: `${formatInches(spec.w)}×${formatInches(spec.h)} in`,
    w: Math.round(spec.w * spec.dpi),
  };
};

/**
 * A frame's print size, from its title: the inches it was given, or for the
 * older print presets ("Print · Poster · 24×36 · 7200×10800") its pixels at
 * 300 DPI. Null for a frame that isn't a print size.
 */
export const printSpecOf = (
  title: string | null | undefined
): PrintSpec | null => {
  const text = title ?? "";
  if (!text.startsWith("Print · ")) {
    return null;
  }
  const px = sizeFromTitle(text);
  if (!px) {
    return null;
  }
  const inches = INCHES_IN_TITLE.exec(text);
  if (inches) {
    const w = Number(inches[1]);
    const h = Number(inches[2]);
    if (w > 0 && h > 0) {
      return { dpi: Math.round(px.w / w), h, w };
    }
  }
  return { dpi: PRINT_DPI, h: px.h / PRINT_DPI, w: px.w / PRINT_DPI };
};

/** "8×10 in · 300 DPI". */
export const printLabel = (spec: PrintSpec): string =>
  `${formatInches(spec.w)}×${formatInches(spec.h)} in · ${spec.dpi} DPI`;
