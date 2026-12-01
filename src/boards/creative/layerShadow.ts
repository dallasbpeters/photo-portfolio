import {
  type ItemShadow,
  itemDropShadowCss,
  itemShadowCss,
  shadowOf,
} from "../../../config/itemShadow";
import type { BoardItem } from "../../types";
import { layerRadius } from "./imageRadius";

/**
 * Which objects take a shadow, and how it is drawn on the canvas.
 *
 * Text is left out: it has its own outline and box (config/textStyle.ts), and
 * a box shadow round a text layer reads as a stray rectangle. A shape casts
 * its shadow from its outline (drop-shadow), since its box isn't its shape;
 * everything else, a browser window included, from its box, so the shadow
 * takes the window's rounded corners.
 */
export const takesShadow = (item: BoardItem): boolean =>
  item.kind !== "text" && item.kind !== "note";

export const layerShadow = (item: BoardItem): ItemShadow | null =>
  takesShadow(item) ? shadowOf(item.config) : null;

/** The style that draws it on the canvas: nothing when there is none. */
export const shadowStyle = (
  item: BoardItem
): { boxShadow?: string; filter?: string } => {
  const shadow = layerShadow(item);
  if (!shadow) {
    return {};
  }
  return item.kind === "drawing"
    ? { filter: itemDropShadowCss(shadow) }
    : { boxShadow: itemShadowCss(shadow) };
};

/**
 * The same on a layer's box in a frame (the artboard, a slide, a component):
 * the box rounds with the layer, so its shadow keeps the layer's corners.
 */
export const layerBoxStyle = (
  item: BoardItem
): { borderRadius?: number; boxShadow?: string; filter?: string } => {
  const style = shadowStyle(item);
  const radius = layerRadius(item);
  return style.boxShadow && radius > 0
    ? { ...style, borderRadius: radius }
    : style;
};

/** The patch that sets (or, with null, removes) an item's shadow. */
export const withShadow = (
  item: BoardItem,
  shadow: ItemShadow | null
): Partial<BoardItem> => {
  const { shadow: _old, ...rest } = item.config ?? {};
  return { config: shadow ? { ...rest, shadow } : rest };
};
