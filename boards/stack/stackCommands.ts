import { BLANK_ITEM } from "../../components/admin/boardEditor/placement.ts";
import {
  layoutStacks,
  newStack,
  type StackConfig,
  stackOf,
} from "../../config/stackLayout.ts";
import type { BoardItem } from "../../types.ts";
import { type DrawingConfig, NO_FILL } from "../drawing/drawing.ts";
import { newItemId } from "../io/newItemId.ts";

/**
 * Making and unmaking auto-layout stacks (config/stackLayout.ts).
 *
 * A stack is a box shape that holds items in order. Made from a selection, it
 * takes them in reading order — top to bottom, or left to right when they are
 * spread across more than down — and sits one step below the lowest of them,
 * so its fill is behind them and nothing else moves in the stacking order.
 */

/** Items a stack can hold: anything with a box, except frames and stacks' own. */
const stackable = (item: BoardItem): boolean => item.kind !== "frame";

export const isStack = (item: BoardItem | null | undefined): boolean =>
  item ? stackOf(item) !== null : false;

/**
 * The component-edit link the chosen layers share, for a stack made inside a
 * component being edited: the box joins the component and is saved with it,
 * as a layer of its own. Null outside an edit, or across two components.
 */
const editLinkShared = (
  chosen: BoardItem[]
): Record<string, unknown> | null => {
  const links = chosen.map((item) =>
    item.kind === "component"
      ? null
      : ((item.config as { component?: unknown } | null)?.component as
          | { c?: unknown; i?: unknown }
          | undefined)
  );
  const [first] = links;
  if (
    !(first && typeof first.c === "string" && typeof first.i === "string") ||
    links.some((l) => l?.i !== first.i)
  ) {
    return null;
  }
  return {
    base: {},
    c: first.c,
    i: first.i,
    l: newItemId().replaceAll("-", "").slice(0, 12),
  };
};

/** True when the items' middles spread further across than down. */
const runsAcross = (items: BoardItem[]): boolean => {
  if (items.length < 2) {
    return false;
  }
  const xs = items.map((i) => i.x + i.width / 2);
  const ys = items.map((i) => i.y + i.height / 2);
  const spread = (v: number[]) => Math.max(...v) - Math.min(...v);
  return spread(xs) > spread(ys);
};

/**
 * The board with the chosen items put into a new stack, and the stack's id.
 *
 * Null when fewer than one item can go in.
 */
export const makeStack = (
  items: BoardItem[],
  ids: readonly string[]
): { id: string; items: BoardItem[] } | null => {
  const chosen = items.filter(
    (item) => ids.includes(item.id) && stackable(item)
  );
  if (chosen.length === 0) {
    return null;
  }
  const left = Math.min(...chosen.map((i) => i.x));
  const top = Math.min(...chosen.map((i) => i.y));
  const right = Math.max(...chosen.map((i) => i.x + i.width));
  const bottom = Math.max(...chosen.map((i) => i.y + i.height));
  // Which way the items run, from their middles rather than their outer box:
  // two wide text boxes one above the other made a box wider than tall, and
  // were laid side by side, the second pushed off to the right.
  const across = runsAcross(chosen);
  const ordered = [...chosen].sort((a, b) =>
    across ? a.x - b.x || a.y - b.y : a.y - b.y || a.x - b.x
  );

  const stack: StackConfig = {
    ...newStack(ordered.map((i) => i.id)),
    direction: across ? "horizontal" : "vertical",
  };
  const config: DrawingConfig = {
    fill: NO_FILL,
    radius: 0,
    stack,
    stroke: "#00000000",
    strokeWidth: 0,
    tool: "rect",
  };
  const z = Math.min(...chosen.map((i) => i.z));
  const id = newItemId();
  const link = editLinkShared(chosen);
  const box: BoardItem = {
    ...BLANK_ITEM,
    config: {
      ...(config as unknown as Record<string, unknown>),
      ...(link ? { component: link } : {}),
    },
    height: bottom - top + stack.padding.top + stack.padding.bottom,
    id,
    kind: "drawing",
    rotation: 0,
    textStyle: null,
    width: right - left + stack.padding.left + stack.padding.right,
    x: left - stack.padding.left,
    y: top - stack.padding.top,
    z,
  } as BoardItem;
  const lifted = items.map((item) =>
    item.z >= z ? { ...item, z: item.z + 1 } : item
  );
  return { id, items: layoutStacks([...lifted, box]) };
};

/** The stack's settings with a change, written back as the item's config. */
export const withStack = (
  item: BoardItem,
  patch: Partial<StackConfig>
): Partial<BoardItem> => {
  const current = stackOf(item);
  if (!current) {
    return {};
  }
  return {
    config: { ...item.config, stack: { ...current, ...patch } },
  };
};

/**
 * Copies with their stacks pointed at the copies.
 *
 * Copying mints new ids, and a copied stack still listing the old ones would
 * pull the originals into it. `idMap` is old id to new; a child that was not
 * copied with its stack is left out of the copy.
 */
export const remapStacks = (
  copies: BoardItem[],
  idMap: ReadonlyMap<string, string>
): BoardItem[] =>
  copies.map((copy) => {
    const stack = stackOf(copy);
    if (!stack) {
      return copy;
    }
    const children = stack.children
      .map((id) => idMap.get(id))
      .filter((id): id is string => id !== undefined);
    return {
      ...copy,
      config: { ...copy.config, stack: { ...stack, children } },
    };
  });

/** `copies[i]` is a copy of `originals[i]`: their stacks pointed at the copies. */
export const stacksOnCopies = (
  originals: readonly BoardItem[],
  copies: BoardItem[]
): BoardItem[] =>
  remapStacks(
    copies,
    new Map(originals.map((o, i) => [o.id, copies[i]?.id ?? o.id]))
  );

/**
 * Stacks that hold nothing given back the layers sitting inside their box.
 *
 * A component saved before its stack kept its items by layer id lost the
 * list, and the stack then held nothing: the gap did nothing and the text
 * was free to scale. The layers are still where the stack placed them, so
 * the ones whose middle is inside the box are taken back, in reading order.
 */
export const healStacks = (items: BoardItem[]): BoardItem[] => {
  const held = new Set(items.flatMap((i) => stackOf(i)?.children ?? []));
  return items.map((item) => {
    const stack = stackOf(item);
    if (!stack || stack.children.length > 0) {
      return item;
    }
    const inside = items.filter((other) => {
      if (other.id === item.id || held.has(other.id) || isStack(other)) {
        return false;
      }
      const cx = other.x + other.width / 2;
      const cy = other.y + other.height / 2;
      return (
        cx >= item.x &&
        cx <= item.x + item.width &&
        cy >= item.y &&
        cy <= item.y + item.height
      );
    });
    if (inside.length === 0) {
      return item;
    }
    const across = stack.direction === "horizontal";
    const children = inside
      .sort((a, b) => (across ? a.x - b.x : a.y - b.y))
      .map((i) => i.id);
    for (const id of children) {
      held.add(id);
    }
    return {
      ...item,
      config: { ...item.config, stack: { ...stack, children } },
    };
  });
};

/**
 * A stack resized by hand keeps the size it was given: a side that was
 * dragged stops hugging its items. Without this the layout put the hugged
 * size straight back, and the stack snapped back as it was let go.
 */
export const sizedByHand = (
  item: BoardItem,
  box: { height: number; width: number }
): Partial<BoardItem> => {
  const stack = stackOf(item);
  if (!stack) {
    return {};
  }
  const next: Partial<StackConfig> = {};
  if (Math.abs(box.width - item.width) >= 1) {
    next.sizeW = "fixed";
  }
  if (Math.abs(box.height - item.height) >= 1) {
    next.sizeH = "fixed";
  }
  return Object.keys(next).length > 0
    ? { config: { ...item.config, stack: { ...stack, ...next } } }
    : {};
};
