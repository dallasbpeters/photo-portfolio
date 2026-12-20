import type { ConceptSlot } from "../../../config/conceptSlots.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";

/**
 * Computed CSS read as the page builder's values (htmlImport.ts): lengths,
 * colors of any kind, weights, faces and flex alignment.
 */

const WEIGHTS = [400, 500, 600, 700] as const;

export const px = (value: string) => Number.parseFloat(value) || 0;

let pen: CanvasRenderingContext2D | null = null;

/**
 * A computed color as hex; transparent when it draws nothing. Any color the
 * browser draws is read, oklch and color() as well as rgb: one pixel is
 * painted in it and read back.
 */
export const hex = (value: string): string | null => {
  pen ??= document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  if (!(pen && value)) {
    return null;
  }
  pen.clearRect(0, 0, 1, 1);
  pen.fillStyle = "#000000";
  pen.fillStyle = value;
  pen.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = pen.getImageData(0, 0, 1, 1).data;
  if (a === 0) {
    return "transparent";
  }
  const part = (n: number) => n.toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}${a < 255 ? part(a) : ""}`;
};

export const weight = (value: string) => {
  const n = Number(value) || 400;
  return WEIGHTS.reduce((best, w) =>
    Math.abs(w - n) < Math.abs(best - n) ? w : best
  );
};

export const family = (value: string): ReviewConceptElement["fontFamily"] => {
  const v = value.toLowerCase();
  if (v.includes("mono")) {
    return "mono";
  }
  return v.includes("serif") && !v.includes("sans-serif") ? "serif" : "sans";
};

export const align = (value: string) =>
  (
    ({
      center: "center",
      end: "end",
      "flex-end": "end",
      "flex-start": "start",
      start: "start",
      stretch: "stretch",
    }) as Record<string, ConceptSlot["align"]>
  )[value];

export const justify = (value: string) =>
  (
    ({
      center: "center",
      end: "end",
      "flex-end": "end",
      "space-around": "around",
      "space-between": "between",
      "space-evenly": "evenly",
    }) as Record<string, ConceptSlot["justify"]>
  )[value] ?? "start";
