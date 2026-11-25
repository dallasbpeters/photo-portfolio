import type { DrawingConfig } from "./drawing";

/**
 * What a shape is painted with beyond a flat colour: a border on only some
 * of its sides, and a picture from the Studio as its fill.
 *
 * Kept apart from drawing.ts and shared, because the board and editor (SVG),
 * the PNG export (canvas) and the HTML5 export (HTML) each draw shapes on
 * their own, and three readings of "which sides" would draw three shapes.
 *
 * A border always sits inside the shape's box, like CSS's border-box: giving
 * a banner's background a 24-unit bottom border never makes the shape any
 * bigger, so it can't push past its frame the way a separate bar could.
 */

export const BORDER_SIDES = ["top", "left", "right", "bottom"] as const;
export type BorderSide = (typeof BORDER_SIDES)[number];

/** The shapes a border can run along only some sides of. */
export const isBoxTool = (tool: string | undefined): boolean =>
  tool === "rect" || tool === "rounded";

/** The sides the border runs along. Absent, or anything but a box: all four. */
export const borderSidesOf = (
  config: Pick<DrawingConfig, "borderSides" | "tool">
): BorderSide[] => {
  if (!(isBoxTool(config.tool) && Array.isArray(config.borderSides))) {
    return [...BORDER_SIDES];
  }
  return BORDER_SIDES.filter((s) => config.borderSides?.includes(s));
};

/** A box's border widths set side by side, when they are. */
const sideWidthsOf = (
  config: Pick<DrawingConfig, "borderWidths" | "tool">
): Partial<Record<BorderSide, number>> | null =>
  isBoxTool(config.tool) && config.borderWidths ? config.borderWidths : null;

/**
 * How wide the border is along one side: its own width when the sides are
 * set one by one, the shape's stroke width otherwise.
 */
export const sideWidthOf = (
  config: Pick<DrawingConfig, "borderWidths" | "strokeWidth" | "tool">,
  side: BorderSide
): number => {
  const own = sideWidthsOf(config)?.[side];
  return Math.max(0, typeof own === "number" ? own : config.strokeWidth);
};

/** The widest side of the border: zero means there is none to draw. */
export const widestBorder = (
  config: Pick<DrawingConfig, "borderWidths" | "strokeWidth" | "tool">
): number => Math.max(...BORDER_SIDES.map((s) => sideWidthOf(config, s)));

/**
 * True when a box's border is drawn side by side: along some sides and not
 * others, or with a width of its own on each.
 */
export const isPartialBorder = (
  config: Pick<DrawingConfig, "borderSides" | "borderWidths" | "tool">
): boolean =>
  sideWidthsOf(config) !== null ||
  borderSidesOf(config).length < BORDER_SIDES.length;

export interface Strip {
  h: number;
  w: number;
  x: number;
  y: number;
}

/**
 * The border as bands just inside the box's edges, one per side. `width` is
 * one width for every side, or each side's own.
 */
export const borderStrips = (
  sides: BorderSide[],
  w: number,
  h: number,
  width: number | ((side: BorderSide) => number)
): Strip[] => {
  const of = (side: BorderSide) =>
    Math.min(typeof width === "number" ? width : width(side), w, h);
  const strip: Record<BorderSide, (t: number) => Strip> = {
    bottom: (t) => ({ h: t, w, x: 0, y: h - t }),
    left: (t) => ({ h, w: t, x: 0, y: 0 }),
    right: (t) => ({ h, w: t, x: w - t, y: 0 }),
    top: (t) => ({ h: t, w, x: 0, y: 0 }),
  };
  return sides.filter((s) => of(s) > 0).map((s) => strip[s](of(s)));
};

/** The Studio picture a shape is filled with, if it has one. */
export const fillImageOf = (config: unknown): string | null => {
  const url = (config as { fillImage?: unknown } | null)?.fillImage;
  return typeof url === "string" && url.length > 0 ? url : null;
};
