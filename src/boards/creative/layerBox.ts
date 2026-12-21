import type { CSSProperties } from "react";
import { cleanItemBox, type ItemBox } from "../../../config/itemBox";
import type { BoardItem } from "../../types";
import { NO_FILL } from "../drawing/drawing";
import { layerRadius } from "./imageRadius";

/**
 * A border and padding round any layer in a frame: text, a picture, a shape,
 * an SVG. Kept on the layer's config as `box`; the layer's box stays its
 * outside edge, and what it shows is drawn inside the border and padding.
 *
 * On screen it is the layer box's own CSS border and padding. An export
 * (PNG, SVG, PDF, print) draws it as two layers: a hollow rectangle for the
 * border, then the layer itself, set inside it (exportLayers.ts).
 */

export type LayerBox = ItemBox;

/** The layer's border and padding, or null when it has neither. */
export const layerBoxOf = (item: Pick<BoardItem, "config">): LayerBox | null =>
  cleanItemBox((item.config as { box?: unknown } | null)?.box);

/** How far in the layer's content starts, each side. */
export const insetOf = (item: Pick<BoardItem, "config">): number => {
  const box = layerBoxOf(item);
  return box ? box.width + box.padding : 0;
};

/** The patch that sets a layer's border and padding (null removes both). */
export const withLayerBox = (
  item: Pick<BoardItem, "config">,
  next: LayerBox | null
): Partial<BoardItem> => {
  const { box: _old, ...rest } = item.config ?? {};
  const keep = next && (next.width > 0 || next.padding > 0);
  return { config: keep ? { ...rest, box: next } : rest };
};

/** The CSS for a layer's box on screen: its border and padding. */
export const layerBoxCss = (item: Pick<BoardItem, "config">): CSSProperties => {
  const box = layerBoxOf(item);
  if (!box) {
    return {};
  }
  return {
    border: box.width > 0 ? `${box.width}px solid ${box.color}` : undefined,
    boxSizing: "border-box",
    padding: box.padding,
  };
};

/** The size the content is drawn at, inside the border and padding. */
export const innerSize = (
  item: Pick<BoardItem, "config">,
  width: number,
  height: number
): { height: number; width: number } => {
  const inset = insetOf(item);
  return {
    height: Math.max(1, height - inset * 2),
    width: Math.max(1, width - inset * 2),
  };
};

/**
 * For an export: each boxed layer as its border (a hollow rectangle the
 * layer's size and turn) and the layer itself, set inside it.
 */
export const expandLayerBoxes = (items: BoardItem[]): BoardItem[] =>
  items.flatMap((item) => {
    const box = layerBoxOf(item);
    if (!box) {
      return [item];
    }
    const inset = box.width + box.padding;
    const { box: _box, ...config } = item.config ?? {};
    const inner: BoardItem = {
      ...item,
      ...innerSize(item, item.width, item.height),
      config: Object.keys(config).length > 0 ? config : null,
      x: item.x + inset,
      y: item.y + inset,
    };
    if (box.width <= 0) {
      return [inner];
    }
    const radius = layerRadius(item);
    const border: BoardItem = {
      ...item,
      body: null,
      config: {
        fill: NO_FILL,
        radius,
        stroke: box.color,
        strokeWidth: box.width,
        tool: radius > 0 ? "rounded" : "rect",
      },
      id: `${item.id}-border`,
      imageUrl: null,
      kind: "drawing",
      thumbUrl: null,
    };
    return [border, inner];
  });

/** The same on the board, where a frame is a backdrop and takes none. */
export const boardItemBoxCss = (
  item: Pick<BoardItem, "config" | "kind">
): CSSProperties => (item.kind === "frame" ? {} : layerBoxCss(item));
