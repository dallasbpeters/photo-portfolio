import type { LogoEntry } from "../../config/brandKit";
import { frameFillHex } from "../../config/frameFill";
import { type Ground, kitLogoLinkOf, linkedTo } from "../../config/logoSet";
import { paintFallback } from "../../config/paletteBinding";
import type { BoardItem } from "../../types";
import { isDrawingConfig, isTransparent } from "../drawing/drawing";
import { luminance } from "../studio/layouts/colorMath";
import { layersOf } from "./creativeModel";

/**
 * Light or dark: the colour behind a layer, for a logo set to Auto
 * (config/logoSet.ts). The topmost filled shape under the layer's centre
 * decides, else the frame's own colour (config/frameFill.ts), else white.
 */

const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;
/** Below this, white reads better on it than black. */
const DARK_BELOW = 0.179;

const holds = (shape: BoardItem, x: number, y: number) =>
  x >= shape.x &&
  x <= shape.x + shape.width &&
  y >= shape.y &&
  y <= shape.y + shape.height;

/** The ground of one shape, or null when it shows no solid colour. */
const groundOfShape = (shape: BoardItem): Ground | null => {
  if (!isDrawingConfig(shape.config)) {
    return null;
  }
  const { fill: paint, fillImage, opacity } = shape.config;
  // A brand colour counts by the colour it saved.
  const fill = paint ? paintFallback(paint) : paint;
  if (fillImage || isTransparent(fill) || !fill || !HEX.test(fill)) {
    return null;
  }
  if (opacity !== undefined && opacity < 0.5) {
    return null;
  }
  return groundOfHex(fill);
};

const groundOfHex = (hex: string): Ground =>
  luminance(hex.slice(0, 7)) < DARK_BELOW ? "dark" : "light";

/** Layers come bottom first; only those under this one count. */
export const groundBehind = (
  item: BoardItem,
  layers: readonly BoardItem[],
  frame?: BoardItem | null
): Ground => {
  const at = layers.findIndex((layer) => layer.id === item.id);
  const below = at < 0 ? layers : layers.slice(0, at);
  const x = item.x + item.width / 2;
  const y = item.y + item.height / 2;
  for (let i = below.length - 1; i >= 0; i -= 1) {
    const shape = below[i];
    if (shape?.kind !== "drawing" || !holds(shape, x, y)) {
      continue;
    }
    const ground = groundOfShape(shape);
    if (ground) {
      return ground;
    }
  }
  const fill = frameFillHex(frame);
  return fill && HEX.test(fill) ? groundOfHex(fill) : "light";
};

/**
 * The board with every Auto logo on this frame showing the logo for the
 * ground now behind it. Run on each editor write, so a new background
 * colour and the logo's new picture are one change and one undo step.
 * The same list back when nothing moved.
 */
export const withAutoGrounds = (
  items: BoardItem[],
  frameId: string,
  kitId: string,
  logos: readonly LogoEntry[]
): BoardItem[] => {
  const frame = items.find((item) => item.id === frameId);
  if (!frame) {
    return items;
  }
  const layers = layersOf(frame, items);
  const moved = new Map<string, Ground>();
  for (const layer of layers) {
    const link = kitLogoLinkOf(layer.config);
    if (!link?.auto || link.kitId !== kitId) {
      continue;
    }
    const ground = groundBehind(layer, layers, frame);
    if (ground !== link.ground) {
      moved.set(layer.id, ground);
    }
  }
  if (moved.size === 0) {
    return items;
  }
  return items.map((item) => {
    const ground = moved.get(item.id);
    return ground ? linkedTo(item, kitId, logos, ground, true) : item;
  });
};
