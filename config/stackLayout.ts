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
/** What laying a stack out changes on one item. */
export interface StackMove {
  /** A text's sizing, set so its box always fits its words. */
  config?: Record<string, unknown>;
  height?: number;
  width?: number;
  x: number;
  y: number;
  /** Raised over the stack's box when something put the box on top of it. */
  z?: number;
}

/** The narrowest a stack's inside can be, so text still has room for a word. */
const MIN_INNER = 24;

const isText = (item: StackItem) =>
  item.kind === "text" || item.kind === "note";

/**
 * How a text in a stack sizes itself: to its words, always, so it can never
 * hang out of the box. Down a stack it fills the width and fits its height;
 * across one it hugs its words both ways.
 */
const textFitFor = (
  kid: StackItem,
  direction: StackDirection
): Record<string, unknown> | undefined => {
  const want = direction === "vertical" ? "height" : "both";
  return kid.config?.autosize === want
    ? undefined
    : { ...kid.config, autosize: want };
};

/**
 * One stack's children placed, and its own box fitted around them.
 *
 * Down a stack, text fills the inside width (the stack's own width, less its
 * padding, and never narrower than its widest picture or shape); everything
 * else keeps its size and lines up by the alignment. The box's height always
 * hugs what is in it. Returns the changes by id, the stack's included.
 */
export const layoutStack = (
  stack: StackItem,
  config: StackConfig,
  byId: ReadonlyMap<string, StackItem>
): Map<string, StackMove> => {
  const kids = config.children
    .map((id) => byId.get(id))
    .filter(
      (kid): kid is StackItem => kid !== undefined && kid.id !== stack.id
    );
  const { padding: p, gap } = config;
  const down = config.direction === "vertical";

  // Down a stack, the inside width is the stack's; text is stretched to it.
  const inner = Math.max(
    MIN_INNER,
    stack.width - p.left - p.right,
    ...kids.filter((k) => !isText(k)).map((k) => k.width)
  );
  const widthOf = (k: StackItem) => (down && isText(k) ? inner : k.width);
  const along = (k: StackItem) => (down ? k.height : widthOf(k));
  const breadth = (k: StackItem) => (down ? widthOf(k) : k.height);

  const room = down ? inner : Math.max(0, ...kids.map(breadth));
  const length =
    kids.reduce((sum, k) => sum + along(k), 0) +
    gap * Math.max(0, kids.length - 1);

  const moves = new Map<string, StackMove>();
  let cursor = 0;
  for (const kid of kids) {
    const side = offset(config.align, room, breadth(kid));
    const move: StackMove = down
      ? { x: stack.x + p.left + side, y: stack.y + p.top + cursor }
      : { x: stack.x + p.left + cursor, y: stack.y + p.top + side };
    // A box raised over its own items (dragged on the board, which lifts
    // what it drags) would hide them: they always sit in front of it.
    if (
      typeof kid.z === "number" &&
      typeof stack.z === "number" &&
      kid.z <= stack.z
    ) {
      move.z = stack.z + 1;
    }
    if (isText(kid)) {
      if (down) {
        move.width = inner;
      }
      const fit = textFitFor(kid, config.direction);
      if (fit) {
        move.config = fit;
      }
    }
    moves.set(kid.id, move);
    cursor += along(kid) + gap;
  }
  // An empty stack keeps its size, so it can still be seen and grabbed.
  if (kids.length > 0) {
    moves.set(stack.id, {
      height: p.top + p.bottom + (down ? length : room),
      width: p.left + p.right + (down ? room : length),
      x: stack.x,
      y: stack.y,
    });
  }
  return moves;
};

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
  for (const s of order) {
    const self = byId.get(s.item.id) ?? s.item;
    for (const [id, move] of layoutStack(self, s.config, byId)) {
      const current = byId.get(id);
      if (current && changes(current, move)) {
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
