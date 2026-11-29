import paper from "paper";
import type { SvgEditorEngine } from "./engine";

/**
 * Gradient fills and dashed strokes, from the panel's Appearance section.
 * Paper.js draws both and writes both into the SVG (a linearGradient or
 * radialGradient, and stroke-dasharray), so a saved file keeps them.
 */

export type FillKind = "solid" | "linear" | "radial";

export interface FillGradient {
  from: string;
  kind: FillKind;
  to: string;
}

const css = (color: paper.Color | null | undefined, fallback: string) =>
  color ? color.toCSS(true) : fallback;

/** The first selected item's fill, as a kind and its two colors. */
export const fillOf = (engine: SvgEditorEngine): FillGradient | null => {
  const [first] = engine.selectedTop;
  const fill = first?.fillColor;
  if (!(first && fill)) {
    return null;
  }
  if (fill.type !== "gradient") {
    const solid = fill.toCSS(true);
    return { from: solid, kind: "solid", to: solid };
  }
  const { stops } = fill.gradient;
  return {
    from: css(stops[0]?.color, "#000000"),
    kind: fill.gradient.radial ? "radial" : "linear",
    to: css(stops.at(-1)?.color, "#ffffff"),
  };
};

/**
 * Fills the selection solid, or with a gradient between two colors: across
 * each shape left to right, or out from its middle.
 */
export const setFill = (engine: SvgEditorEngine, next: FillGradient) => {
  const items = engine.selectedTop;
  if (items.length === 0) {
    return;
  }
  engine.checkpoint();
  for (const item of items) {
    if (next.kind === "solid") {
      item.fillColor = new paper.Color(next.from);
      continue;
    }
    const box = item.bounds;
    const radial = next.kind === "radial";
    item.fillColor = new paper.Color({
      destination: radial
        ? box.center.add(
            new paper.Point(Math.max(box.width, box.height) / 2, 0)
          )
        : box.rightCenter,
      gradient: { radial, stops: [next.from, next.to] },
      origin: radial ? box.center : box.leftCenter,
    });
  }
  engine.notify();
};

/** The first selected item's dash length; 0 for a solid line. */
export const dashOf = (engine: SvgEditorEngine): number => {
  const [first] = engine.selectedTop;
  return first?.dashArray?.[0] ?? 0;
};

/** Dashes of this length with gaps the same, or a solid line with 0. */
export const setDash = (engine: SvgEditorEngine, length: number) => {
  const items = engine.selectedTop;
  if (items.length === 0) {
    return;
  }
  engine.checkpoint();
  for (const item of items) {
    item.dashArray = length > 0 ? [length, length] : [];
  }
  engine.notify();
};
