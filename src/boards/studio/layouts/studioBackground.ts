import { numOr } from "../generators/cellField";
import type { StudioValues } from "../types";
import type { LayoutKit } from "./layoutTool";
import { raw } from "./tape";

/**
 * A Studio picture under a layout: any image tool (a gradient, a pattern, a
 * halftone), with the settings it was picked with, drawn live at the size of
 * the box it fills. Stored on the setting as JSON, `{ tool, values }`, so
 * the picture stays what it was picked as even after that tool is changed.
 */

export interface StudioPick {
  tool: string;
  values: StudioValues;
}

const SVG_OPEN = /^<svg\b[^>]*>/;
const SVG_CLOSE = /<\/svg>\s*$/;

/** The setting's picture, or null when none is picked. */
export const studioPickOf = (value: unknown): StudioPick | null => {
  if (typeof value !== "string" || !value.startsWith("{")) {
    return null;
  }
  try {
    const parsed = JSON.parse(value) as Partial<StudioPick>;
    return typeof parsed.tool === "string" &&
      parsed.values &&
      typeof parsed.values === "object"
      ? { tool: parsed.tool, values: parsed.values }
      : null;
  } catch {
    return null;
  }
};

/**
 * The picture filling the box, as an SVG of its own nested in the page, at
 * the opacity asked (0–100). Empty when nothing is picked, or where no tool
 * can be drawn (a page rendered away from the Studio).
 */
export const studioBackground = (
  k: LayoutKit,
  box: { h: number; w: number; x: number; y: number },
  pickKey: string,
  opacityKey: string
): string => {
  const pick = studioPickOf(k.v[pickKey]);
  if (!(pick && k.renderTool) || box.w <= 0 || box.h <= 0) {
    return "";
  }
  const svg = k.renderTool(pick.tool, pick.values, {
    h: Math.round(box.h),
    w: Math.round(box.w),
  });
  if (!svg) {
    return "";
  }
  const opacity = Math.min(1, Math.max(0, numOr(k.v[opacityKey], 100) / 100));
  const inner = svg.trim().replace(SVG_OPEN, "").replace(SVG_CLOSE, "");
  return raw(
    `<svg x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" viewBox="0 0 ${Math.round(box.w)} ${Math.round(box.h)}" preserveAspectRatio="none" opacity="${opacity}">${inner}</svg>`
  );
};
