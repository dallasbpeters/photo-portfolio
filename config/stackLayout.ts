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

export type StackDirection = "horizontal" | "vertical";
export type StackAlign = "center" | "end" | "start";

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
  padding: StackPadding;
  shadow: StackShadow | null;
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
    padding: parsePadding(o.padding),
    shadow: parseShadow(o.shadow),
  };
};

/** The stack an item is, or null. */
export const stackOf = (item: StackItem): StackConfig | null =>
  item.kind === "drawing" ? parseStack(item.config?.stack) : null;

/** Where `extent` sits in `room` for an alignment. */
const offset = (align: StackAlign, room: number, extent: number) => {
  if (align === "center") {
    return (room - extent) / 2;
  }
  return align === "end" ? room - extent : 0;
};

/**
 * One stack's children placed, and its own box fitted around them.
 *
 * Returns the moves as patches by id, the stack's included.
 */
export const layoutStack = (
  stack: StackItem,
  config: StackConfig,
  byId: ReadonlyMap<string, StackItem>
): Map<string, { height?: number; width?: number; x: number; y: number }> => {
  const kids = config.children
    .map((id) => byId.get(id))
    .filter(
      (kid): kid is StackItem => kid !== undefined && kid.id !== stack.id
    );
  const { padding: p, gap } = config;
  const across = config.direction === "vertical";
  const along = (k: StackItem) => (across ? k.height : k.width);
  const breadth = (k: StackItem) => (across ? k.width : k.height);

  const room = Math.max(0, ...kids.map(breadth));
  const length =
    kids.reduce((sum, k) => sum + along(k), 0) +
    gap * Math.max(0, kids.length - 1);

  const moves = new Map<
    string,
    { height?: number; width?: number; x: number; y: number }
  >();
  let cursor = 0;
  for (const kid of kids) {
    const side = offset(config.align, room, breadth(kid));
    moves.set(
      kid.id,
      across
        ? { x: stack.x + p.left + side, y: stack.y + p.top + cursor }
        : { x: stack.x + p.left + cursor, y: stack.y + p.top + side }
    );
    cursor += along(kid) + gap;
  }
  // An empty stack keeps its size, so it can still be seen and grabbed.
  if (kids.length > 0) {
    moves.set(stack.id, {
      height: p.top + p.bottom + (across ? length : room),
      width: p.left + p.right + (across ? room : length),
      x: stack.x,
      y: stack.y,
    });
  }
  return moves;
};

const NEAR = 0.01;
const same = (a: number, b: number | undefined) =>
  b === undefined || Math.abs(a - b) < NEAR;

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

  // Inner stacks first: a stack whose children include no stack still to do.
  const stackIds = new Set(stacks.map((s) => s.item.id));
  const order: typeof stacks = [];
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

  const byId = new Map<string, StackItem>(items.map((i) => [i.id, i]));
  let changed = false;
  for (const s of order) {
    const self = byId.get(s.item.id) ?? s.item;
    for (const [id, move] of layoutStack(self, s.config, byId)) {
      const current = byId.get(id);
      if (
        current &&
        !(
          same(current.x, move.x) &&
          same(current.y, move.y) &&
          same(current.width, move.width) &&
          same(current.height, move.height)
        )
      ) {
        byId.set(id, { ...current, ...move });
        changed = true;
      }
    }
  }
  return changed
    ? items.map((item) => (byId.get(item.id) ?? item) as T)
    : items;
};

/** The stack holding an item, if any. */
export const stackHolding = <T extends StackItem>(
  items: readonly T[],
  id: string
): T | null =>
  items.find((item) => stackOf(item)?.children.includes(id) ?? false) ?? null;
