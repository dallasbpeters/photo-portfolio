import type {
  ItemSizing,
  StackAlign,
  StackConfig,
  StackItem,
  StackJustify,
  StackSizing,
} from "./stackLayout.js";

/**
 * How one auto-layout stack places what it holds, as in Figma or CSS flex.
 *
 * The stack runs along a main axis (down or across) and its items line up on
 * the other, the cross axis. Each side of the stack hugs its items or keeps
 * the size it was given; each item hugs its own content, keeps its size, or
 * fills: across the stack it takes the whole inside, along it the room left.
 *
 * Text always fits its words: hugged, its box is as wide as its longest line;
 * filling or fixed, it keeps that width and grows down to its lines. So a
 * stack never has text hanging out of it.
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

/** The narrowest an item or the inside can be: room for a word. */
const MIN = 24;

const isText = (item: StackItem) =>
  item.kind === "text" || item.kind === "note";

/** The stack's own sizing on one side. Down a stack, its width is fixed. */
export const stackSizing = (
  config: StackConfig,
  side: "h" | "w"
): StackSizing => {
  const set = side === "w" ? config.sizeW : config.sizeH;
  if (set) {
    return set;
  }
  return side === "w" && config.direction === "vertical" ? "fixed" : "hug";
};

/**
 * An item's sizing on one side. Unless set, text fills across a stack that
 * runs down and hugs otherwise; everything else keeps its size.
 */
export const itemSizing = (
  config: StackConfig,
  item: StackItem,
  side: "h" | "w"
): ItemSizing => {
  const set = config.items?.[item.id]?.[side];
  if (set) {
    return set;
  }
  if (!isText(item)) {
    return "fixed";
  }
  return side === "w" && config.direction === "vertical" ? "fill" : "hug";
};

/** How a text fits its words: hugged across, both ways; else down only. */
const textFitFor = (
  kid: StackItem,
  width: ItemSizing
): Record<string, unknown> | undefined => {
  const want = width === "hug" ? "both" : "height";
  return kid.config?.autosize === want
    ? undefined
    : { ...kid.config, autosize: want };
};

/** Where `extent` sits in `room` for an alignment. */
const offset = (align: StackAlign, room: number, extent: number) => {
  if (align === "center") {
    return (room - extent) / 2;
  }
  return align === "end" ? room - extent : 0;
};

/** Where the run starts and the extra gap, when it is shorter than the room. */
const spread = (
  justify: StackJustify,
  leftover: number,
  count: number
): { extraGap: number; start: number } => {
  if (leftover <= 0) {
    return { extraGap: 0, start: 0 };
  }
  if (justify === "between") {
    return count > 1
      ? { extraGap: leftover / (count - 1), start: 0 }
      : { extraGap: 0, start: 0 };
  }
  if (justify === "center") {
    return { extraGap: 0, start: leftover / 2 };
  }
  return { extraGap: 0, start: justify === "end" ? leftover : 0 };
};

interface Axes {
  cross: "h" | "w";
  down: boolean;
  main: "h" | "w";
  padCross: number;
  padMain: number;
}

const axesOf = (config: StackConfig): Axes => {
  const down = config.direction === "vertical";
  const p = config.padding;
  return {
    cross: down ? "w" : "h",
    down,
    main: down ? "h" : "w",
    padCross: down ? p.left + p.right : p.top + p.bottom,
    padMain: down ? p.top + p.bottom : p.left + p.right,
  };
};

const sizeOf = (k: StackItem, side: "h" | "w") =>
  side === "w" ? k.width : k.height;

/** The inside across: the stack's own, or its widest item's, at least. */
const innerCrossOf = (
  stack: StackItem,
  config: StackConfig,
  kids: StackItem[],
  a: Axes
): number => {
  const own = kids
    .filter((k) => itemSizing(config, k, a.cross) !== "fill")
    .map((k) => sizeOf(k, a.cross));
  const fixed =
    stackSizing(config, a.cross) === "fixed"
      ? sizeOf(stack, a.cross) - a.padCross
      : 0;
  return Math.max(MIN, fixed, ...own);
};

interface Run {
  /** The length each filling item takes; 0 when nothing fills. */
  fill: number;
  inner: number;
}

/** The inside along, and the length an item that fills it takes. */
const runOf = (
  stack: StackItem,
  config: StackConfig,
  kids: StackItem[],
  a: Axes
): Run => {
  const fixed = stackSizing(config, a.main) === "fixed";
  const fills = fixed
    ? kids.filter((k) => itemSizing(config, k, a.main) === "fill")
    : [];
  const gaps = config.gap * Math.max(0, kids.length - 1);
  const own =
    kids
      .filter((k) => !fills.includes(k))
      .reduce((sum, k) => sum + sizeOf(k, a.main), 0) + gaps;
  if (!fixed) {
    return { fill: 0, inner: own };
  }
  const inner = Math.max(
    sizeOf(stack, a.main) - a.padMain,
    own + fills.length * MIN
  );
  return {
    fill: fills.length > 0 ? Math.max(MIN, (inner - own) / fills.length) : 0,
    inner,
  };
};

/** The sizes and settings an item takes beyond its place. */
const sizedMove = (
  move: StackMove,
  kid: StackItem,
  stack: StackItem,
  config: StackConfig,
  sizes: { cross: number; main: number },
  a: Axes
): StackMove => {
  const next = { ...move };
  // A text's height is its words', so it never fills or keeps one.
  const sets = (side: "h" | "w") => !(side === "h" && isText(kid));
  if (sets(a.main) && sizes.main !== sizeOf(kid, a.main)) {
    next[a.main === "h" ? "height" : "width"] = sizes.main;
  }
  if (sets(a.cross) && sizes.cross !== sizeOf(kid, a.cross)) {
    next[a.cross === "h" ? "height" : "width"] = sizes.cross;
  }
  // Always in front of the stack's box, which a board drag lifts.
  if (
    typeof kid.z === "number" &&
    typeof stack.z === "number" &&
    kid.z <= stack.z
  ) {
    next.z = stack.z + 1;
  }
  if (isText(kid)) {
    const fit = textFitFor(kid, itemSizing(config, kid, "w"));
    if (fit) {
      next.config = fit;
    }
  }
  return next;
};

/**
 * One stack's children placed and sized, and its own box fitted round them.
 * Returns the changes by id, the stack's included.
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
  const a = axesOf(config);
  const p = config.padding;
  const innerCross = innerCrossOf(stack, config, kids, a);
  const run = runOf(stack, config, kids, a);
  const mainOf = (k: StackItem) =>
    run.fill > 0 && itemSizing(config, k, a.main) === "fill"
      ? run.fill
      : sizeOf(k, a.main);
  const crossOf = (k: StackItem) =>
    itemSizing(config, k, a.cross) === "fill" ? innerCross : sizeOf(k, a.cross);
  const gaps = config.gap * Math.max(0, kids.length - 1);
  const used = kids.reduce((sum, k) => sum + mainOf(k), 0) + gaps;
  const { extraGap, start } = spread(
    config.justify ?? "start",
    run.fill > 0 ? 0 : run.inner - used,
    kids.length
  );

  const moves = new Map<string, StackMove>();
  let cursor = start;
  for (const kid of kids) {
    const sizes = { cross: crossOf(kid), main: mainOf(kid) };
    const side = offset(config.align, innerCross, sizes.cross);
    const place: StackMove = a.down
      ? { x: stack.x + p.left + side, y: stack.y + p.top + cursor }
      : { x: stack.x + p.left + cursor, y: stack.y + p.top + side };
    moves.set(kid.id, sizedMove(place, kid, stack, config, sizes, a));
    cursor += sizes.main + config.gap + extraGap;
  }
  if (kids.length > 0) {
    const along = a.padMain + run.inner;
    const across = a.padCross + innerCross;
    moves.set(stack.id, {
      height: a.down ? along : across,
      width: a.down ? across : along,
      x: stack.x,
      y: stack.y,
    });
  }
  return moves;
};
