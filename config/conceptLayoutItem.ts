import { bounded } from "./conceptValues.js";

/**
 * How a layer sizes and places itself inside a stack or grid, as Framer's
 * layout panel does: each axis Fixed, Fill, Fit or a share of the parent,
 * with limits, and a position (in the flow, pinned in the parent, or sticky
 * while the page scrolls).
 */

export const ITEM_SIZE_MODES = ["fit", "fill", "fixed", "relative"] as const;
export type ItemSizeMode = (typeof ITEM_SIZE_MODES)[number];

export interface ItemSize {
  mode: ItemSizeMode;
  /** Pixels when fixed, percent of the parent when relative. */
  value?: number;
}

/** `fixed` holds its place on the screen as the page scrolls. */
export const ITEM_POSITIONS = [
  "relative",
  "absolute",
  "sticky",
  "fixed",
] as const;
export type ItemPosition = (typeof ITEM_POSITIONS)[number];

export const ITEM_LIMITS = [
  "minWidth",
  "maxWidth",
  "minHeight",
  "maxHeight",
] as const;
export const ITEM_OFFSETS = ["top", "right", "bottom", "left"] as const;

export interface LayoutItem {
  bottom?: number;
  height?: ItemSize;
  left?: number;
  maxHeight?: number;
  maxWidth?: number;
  minHeight?: number;
  minWidth?: number;
  position?: ItemPosition;
  right?: number;
  top?: number;
  width?: ItemSize;
  z?: number;
}

const SIZE_MAX = 12_000;

const cleanSize = (value: unknown): ItemSize | undefined => {
  const raw = value as Partial<ItemSize> | null;
  if (!(raw && ITEM_SIZE_MODES.includes(raw.mode as ItemSizeMode))) {
    return;
  }
  const mode = raw.mode as ItemSizeMode;
  if (mode === "fixed") {
    return { mode, value: bounded(raw.value, 0, SIZE_MAX, 100) };
  }
  if (mode === "relative") {
    return { mode, value: bounded(raw.value, 1, 100, 100) };
  }
  return { mode };
};

const numberOf = (value: unknown, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? bounded(value, min, max, 0)
    : undefined;

/** A layer's layout settings, kept only where set. */
export function cleanLayoutItem(value: unknown): {
  layoutItem?: LayoutItem;
} {
  if (!value || typeof value !== "object") {
    return {};
  }
  const raw = value as Record<string, unknown>;
  const item: LayoutItem = {};
  const width = cleanSize(raw.width);
  const height = cleanSize(raw.height);
  if (width) {
    item.width = width;
  }
  if (height) {
    item.height = height;
  }
  for (const key of ITEM_LIMITS) {
    const n = numberOf(raw[key], 0, SIZE_MAX);
    if (n !== undefined) {
      item[key] = n;
    }
  }
  if (ITEM_POSITIONS.includes(raw.position as ItemPosition)) {
    item.position = raw.position as ItemPosition;
  }
  for (const key of ITEM_OFFSETS) {
    const n = numberOf(raw[key], -SIZE_MAX, SIZE_MAX);
    if (n !== undefined) {
      item[key] = n;
    }
  }
  const z = numberOf(raw.z, -100, 100);
  if (z !== undefined) {
    item.z = z;
  }
  return Object.keys(item).length ? { layoutItem: item } : {};
}

const sizeCss = (size: ItemSize | undefined): string | undefined => {
  if (size?.mode === "fixed") {
    return `${size.value ?? 100}px`;
  }
  if (size?.mode === "relative") {
    return `${size.value ?? 100}%`;
  }
  return size?.mode === "fit" ? "fit-content" : undefined;
};

const px = (n: number | undefined) => (n === undefined ? undefined : `${n}px`);

/**
 * The item's own CSS. Fill depends on the parent's direction, so it is left
 * to the stylesheet through the item's data-w and data-h attributes.
 */
export const layoutItemStyle = (
  item: LayoutItem
): Record<string, string | number | undefined> => {
  const positioned = item.position && item.position !== "relative";
  return {
    bottom: positioned ? px(item.bottom) : undefined,
    height: sizeCss(item.height),
    left: positioned ? px(item.left) : undefined,
    maxHeight: px(item.maxHeight),
    maxWidth: px(item.maxWidth),
    minHeight: px(item.minHeight),
    minWidth: px(item.minWidth),
    position: item.position,
    right: positioned ? px(item.right) : undefined,
    top: positioned ? px(item.top) : undefined,
    width: sizeCss(item.width),
    zIndex: item.z,
  };
};
