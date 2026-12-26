import { frameFillOf } from "../../config/frameFill";
import {
  mapPalettePaints,
  parsePaletteToken,
} from "../../config/paletteBinding";
import type { BoardItem } from "../../types";
import { expandAll } from "../components/model";
import { componentById } from "../components/store";
import { expandLayerBoxes } from "./layerBox";

/** Standalone SVG, canvas and print HTML need the current paint at export time. */
const paletteStyle = () => {
  const scope = document.querySelector("[data-board-palette]");
  return scope ? getComputedStyle(scope) : null;
};

/**
 * A frame's own background colour (config/frameFill.ts) as the colour it
 * is now: a brand colour read from the open brand, else its saved hex.
 * Null when the frame has none.
 */
export function exportFrameFill(frame: unknown): string | null {
  const fill = frameFillOf(
    frame as { config?: Record<string, unknown> | null } | null
  );
  const token = fill ? parsePaletteToken(fill) : null;
  if (!token) {
    return fill;
  }
  return (
    paletteStyle()?.getPropertyValue(`--kit-${token[1]}`).trim() || token[2]
  );
}

export function exportLayers(items: BoardItem[]): BoardItem[] {
  const style = paletteStyle();
  // A layer's border and padding become a border layer and an inset layer.
  const flat = expandLayerBoxes(expandAll(items, componentById));
  return mapPalettePaints(flat, (value) => {
    const token = parsePaletteToken(value);
    if (!token) {
      return value;
    }
    return style?.getPropertyValue(`--kit-${token[1]}`).trim() || token[2];
  });
}
