/**
 * Auto layout: a box that stacks the items in it, like Figma's auto layout.
 *
 * A stack is a rectangle shape (a `drawing` item) whose config carries a
 * `stack`: the ids of the items it holds, in order, and how to lay them out.
 * The items stay ordinary items — text stays editable text, a component stays
 * a component — and the stack only decides where they sit. Its own box hugs
 * them: padding around, a gap between, and the rectangle's fill, border and
 * corner radius drawn behind them, with a shadow under it.
 *
 * Laid out from data on every change rather than by the drag that caused it,
 * so a stack moved, a text retyped, a child deleted or an undo all settle the
 * same way and no gesture has to know about stacks.
 *
 * Shared by the browser and the server, so it uses no browser or Node globals.
 */

import {
  itemSizing,
  layoutStack,
  type StackMove,
  stackSizing,
} from "./stackFlow.js";

export type StackDirection = "horizontal" | "vertical";
export type StackAlign = "center" | "end" | "start";
/** Along the stack, when it is longer than what it holds. */
export type StackJustify = "between" | "center" | "end" | "start";
/** A stack's own width or height: fitted round its items, or as set. */
export type StackSizing = "fixed" | "hug";
/** An item's width or height in a stack: its own, fitted, or the room left. */
export type ItemSizing = "fill" | "fixed" | "hug";

export interface ItemSizes {
  h?: ItemSizing;
  w?: ItemSizing;
}

export interface StackPadding {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

export interface StackShadow {
  blur: number;
  color: string;
  x: number;
  y: number;
}

export interface StackConfig {
  /** How children line up across the stack. */
  align: StackAlign;
  /** The items in the stack, first to last. */
  children: string[];
  direction: StackDirection;
  gap: number;
  /** Each item's sizing, by id, where it isn't the default (stackFlow.ts). */
  items?: Record<string, ItemSizes>;
  justify?: StackJustify;
  padding: StackPadding;
  shadow: StackShadow | null;
  /** The stack's own height: absent hugs. */
  sizeH?: StackSizing;
  /** The stack's own width: absent is fixed down a stack, hug across one. */
  sizeW?: StackSizing;
}

/** What a stack is laid out over: any item with a box. */
export interface StackItem {
  config?: Record<string, unknown> | null;
  height: number;
  id: string;
  kind: string;
  width: number;
  x: number;
  y: number;
  /** Stacking order, where the caller has one: items stay over their box. */
  z?: number;
}

const MAX_CHILDREN = 200;
const MAX_SPACE = 2000;
const HEX = /^#[0-9a-f]{3,8}$/i;

const clamp = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;

export const DEFAULT_SHADOW: StackShadow = {
  blur: 16,
  color: "#00000040",
  x: 0,
  y: 4,
};

export const newStack = (children: string[]): StackConfig => ({
  align: "start",
  children,
  direction: "vertical",
  gap: 12,
  padding: { bottom: 16, left: 16, right: 16, top: 16 },
  shadow: null,
});

const parsePadding = (raw: unknown): StackPadding => {
  const o = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  return {
    bottom: clamp(o.bottom, 0, MAX_SPACE, 16),
    left: clamp(o.left, 0, MAX_SPACE, 16),
    right: clamp(o.right, 0, MAX_SPACE, 16),
    top: clamp(o.top, 0, MAX_SPACE, 16),
  };
};

const parseShadow = (raw: unknown): StackShadow | null => {
  if (typeof raw !== "object" || raw === null) {
    return null;
  }
  const o = raw as Record<string, unknown>;
  return {
    blur: clamp(o.blur, 0, 200, DEFAULT_SHADOW.blur),
    color:
      typeof o.color === "string" && HEX.test(o.color)
        ? o.color
        : DEFAULT_SHADOW.color,
    x: clamp(o.x, -500, 500, 0),
    y: clamp(o.y, -500, 500, DEFAULT_SHADOW.y),
  };
};

const ITEM_SIZING = new Set(["fill", "fixed", "hug"]);
const JUSTIFY = new Set(["between", "center", "end", "start"]);
const sizingOf = (v: unknown) =>
  v === "hug" || v === "fixed" ? (v as StackSizing) : undefined;
const itemSizingOf = (v: unknown) =>
  ITEM_SIZING.has(v as string) ? (v as ItemSizing) : undefined;

/** One item's sizing, or null when neither side is set. */
const parseItemSizes = (entry: unknown): ItemSizes | null => {
  if (typeof entry !== "object" || entry === null) {
    return null;
  }
  const e = entry as Record<string, unknown>;
  const w = itemSizingOf(e.w);
  const h = itemSizingOf(e.h);
  if (!(w || h)) {
    return null;
  }
  return { ...(w ? { w } : {}), ...(h ? { h } : {}) };
};

/** The items' sizing, by id, for the items the stack holds. */
const parseItems = (
  raw: unknown,
  children: string[]
): Record<string, ItemSizes> | undefined => {
  if (typeof raw !== "object" || raw === null) {
    return;
  }
  const items: Record<string, ItemSizes> = {};
  for (const id of children) {
    const sizes = parseItemSizes((raw as Record<string, unknown>)[id]);
    if (sizes) {
      items[id] = sizes;
    }
  }
  return Object.keys(items).length > 0 ? items : undefined;
};

/** Justify, the stack's own sizing and its items' sizing, where set. */
const parseSizing = (
  o: Record<string, unknown>,
  children: string[]
): Pick<StackConfig, "items" | "justify" | "sizeH" | "sizeW"> => {
  const justify = JUSTIFY.has(o.justify as string)
    ? (o.justify as StackJustify)
    : undefined;
  const sizeW = sizingOf(o.sizeW);
  const sizeH = sizingOf(o.sizeH);
  const items = parseItems(o.items, children);
  return {
    ...(justify ? { justify } : {}),
    ...(sizeW ? { sizeW } : {}),
    ...(sizeH ? { sizeH } : {}),
    ...(items ? { items } : {}),
  };
};

/** A stored stack, made safe; null when it is not one. */
export const parseStack = (raw: unknown): StackConfig | null => {
  if (typeof raw !== "object" || raw === null) {
    return null;
  }
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.children)) {
    return null;
  }
  const children = [
    ...new Set(
      o.children.filter(
        (id): id is string => typeof id === "string" && id.length <= 64
      )
    ),
  ].slice(0, MAX_CHILDREN);
  return {
    align: o.align === "center" || o.align === "end" ? o.align : "start",
    children,
    direction: o.direction === "horizontal" ? "horizontal" : "vertical",
    gap: clamp(o.gap, 0, MAX_SPACE, 12),
    ...parseSizing(o, children),
    padding: parsePadding(o.padding),
    shadow: parseShadow(o.shadow),
  };
};

/** The stack an item is, or null. */
export const stackOf = (item: StackItem): StackConfig | null =>
  item.kind === "drawing" ? parseStack(item.config?.stack) : null;

/**
 * One stack's children placed, and its own box fitted around them.
 *
 * Returns the moves as patches by id, the stack's included.
 */
const NEAR = 0.01;
const same = (a: number, b: number | undefined) =>
  b === undefined || Math.abs(a - b) < NEAR;

/** True when a move changes anything on the item. */
const changes = (current: StackItem, move: StackMove): boolean =>
  move.config !== undefined ||
  move.z !== undefined ||
  !(
    same(current.x, move.x) &&
    same(current.y, move.y) &&
    same(current.width, move.width) &&
    same(current.height, move.height)
  );

interface Laid<T> {
  config: StackConfig;
  item: T;
}

/** Each item in one stack only: the first that lists it keeps it. */
const claimOnce = <T>(stacks: Laid<T>[]): Laid<T>[] => {
  const claimed = new Set<string>();
  for (const s of stacks) {
    s.config.children = s.config.children.filter((id) => {
      if (claimed.has(id)) {
        return false;
      }
      claimed.add(id);
      return true;
    });
  }
  return stacks;
};

/** Inner stacks first: a stack waits for every stack it holds. */
const innerFirst = <T extends StackItem>(stacks: Laid<T>[]): Laid<T>[] => {
  const stackIds = new Set(stacks.map((s) => s.item.id));
  const order: Laid<T>[] = [];
  const done = new Set<string>();
  let progressed = true;
  while (order.length < stacks.length && progressed) {
    progressed = false;
    for (const s of stacks) {
      if (
        !done.has(s.item.id) &&
        s.config.children.every((id) => !stackIds.has(id) || done.has(id))
      ) {
        order.push(s);
        done.add(s.item.id);
        progressed = true;
      }
    }
  }
  return order;
};

/**
 * Every stack on the board laid out.
 *
 * The same array comes back when nothing moved, so a caller can tell. A stack
 * inside another is laid out first, so the outer one stacks its final size.
 * An item claimed by two stacks belongs to the first.
 */
export const layoutStacks = <T extends StackItem>(items: T[]): T[] => {
  const stacks = items
    .map((item) => ({ config: stackOf(item), item }))
    .filter((s): s is { config: StackConfig; item: T } => s.config !== null);
  if (stacks.length === 0) {
    return items;
  }

  const order = innerFirst(claimOnce(stacks));
  const byId = new Map<string, StackItem>(items.map((i) => [i.id, i]));
  let changed = false;
  // A stack filling its parent takes the size the parent gives it, which is
  // only known once the parent is laid out; its own text then wraps to that
  // size and changes its height, which the parent stacks. So the passes go
  // round until nothing moves, a few times at most.
  for (let pass = 0; pass < PASSES; pass += 1) {
    const filled = filledSides(order, byId);
    let moved = false;
    for (const s of order) {
      const self = byId.get(s.item.id) ?? s.item;
      const config = effectiveConfig(s.config, filled.get(s.item.id), byId);
      for (const [id, move] of layoutStack(self, config, byId)) {
        const current = byId.get(id);
        if (current && changes(current, move)) {
          byId.set(id, { ...current, ...move });
          moved = true;
        }
      }
    }
    changed ||= moved;
    if (!moved) {
      break;
    }
  }
  return changed
    ? items.map((item) => (byId.get(item.id) ?? item) as T)
    : items;
};

/** Enough rounds for a stack in a stack in a stack to settle. */
const PASSES = 4;

/** Which sides of each stack its parent sizes, by filling it. */
const filledSides = <T extends StackItem>(
  order: Laid<T>[],
  byId: ReadonlyMap<string, StackItem>
): Map<string, { h: boolean; w: boolean }> => {
  const filled = new Map<string, { h: boolean; w: boolean }>();
  for (const s of order) {
    const along = s.config.direction === "vertical" ? "h" : "w";
    const mainFixed =
      stackSizing(s.config, along) === "fixed" ||
      fillsAlong(s.config, byId, along);
    for (const id of s.config.children) {
      const kid = byId.get(id);
      if (!(kid && stackOf(kid))) {
        continue;
      }
      const fills = (side: "h" | "w") =>
        itemSizing(s.config, kid, side) === "fill" &&
        (side !== along || mainFixed);
      filled.set(id, { h: fills("h"), w: fills("w") });
    }
  }
  return filled;
};

/** Whether anything in the stack fills along it. */
const fillsAlong = (
  config: StackConfig,
  byId: ReadonlyMap<string, StackItem>,
  along: "h" | "w"
): boolean =>
  config.children.some((id) => {
    const kid = byId.get(id);
    return kid ? itemSizing(config, kid, along) === "fill" : false;
  });

/**
 * A stack as it is laid out: a side its parent fills, or a side something
 * inside it fills along, keeps its size rather than hugging (as in Figma: a
 * hugging row whose text is set to fill keeps its width, and the text takes
 * the room left).
 */
const effectiveConfig = (
  config: StackConfig,
  filled: { h: boolean; w: boolean } | undefined,
  byId: ReadonlyMap<string, StackItem>
): StackConfig => {
  const along = config.direction === "vertical" ? "h" : "w";
  const key = (side: "h" | "w") => (side === "w" ? "sizeW" : "sizeH");
  const next = { ...config };
  for (const side of ["h", "w"] as const) {
    const byParent = filled?.[side] === true;
    const byKids =
      side === along && config[key(side)] === undefined
        ? fillsAlong(config, byId, side)
        : false;
    if (byParent || byKids) {
      next[key(side)] = "fixed";
    }
  }
  return next;
};

/** The stack holding an item, if any. */
export const stackHolding = <T extends StackItem>(
  items: readonly T[],
  id: string
): T | null =>
  items.find((item) => stackOf(item)?.children.includes(id) ?? false) ?? null;
