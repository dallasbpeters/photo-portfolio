import { type StackConfig, stackOf } from "../../../config/stackLayout";
import type { BoardItem } from "../../types";
import { moveInStack } from "../creative/creativeModel";

/**
 * The layers list as a tree: a stack is a group, its items listed under it in
 * stack order, and a drop in the list can put layers into a stack, move them
 * within one, or take them out of it.
 */

export interface LayerNode {
  children: LayerNode[];
  depth: number;
  item: BoardItem;
}

/** Where a drop in the list lands. */
export type LayerDrop =
  /** In front of (`before`) or behind (`after`) a row, beside it. */
  | { id: string; kind: "after" | "before" }
  /** Into a stack, after its last item. */
  | { id: string; kind: "into" }
  /** At the back, outside every stack. */
  | { kind: "end" };

const holderOf = (layers: readonly BoardItem[], id: string): BoardItem | null =>
  layers.find((l) => stackOf(l)?.children.includes(id) ?? false) ?? null;

/** The layers as the list shows them: front first, each stack's items under it. */
export const layerTree = (layers: readonly BoardItem[]): LayerNode[] => {
  const byId = new Map(layers.map((l) => [l.id, l]));
  const claimed = new Set(layers.flatMap((l) => stackOf(l)?.children ?? []));
  // Each layer is listed once: a layer two stacks both claim stays under the
  // first, rather than showing twice and answering to two rows.
  const placed = new Set<string>();
  const nodeOf = (item: BoardItem, depth: number): LayerNode => {
    placed.add(item.id);
    const children: LayerNode[] = [];
    for (const id of stackOf(item)?.children ?? []) {
      const child = byId.get(id);
      if (child && !placed.has(id)) {
        children.push(nodeOf(child, depth + 1));
      }
    }
    return { children, depth, item };
  };
  return [...layers]
    .filter((l) => !claimed.has(l.id))
    .sort((a, b) => b.z - a.z)
    .map((l) => nodeOf(l, 0));
};

/** An item and everything a stack of it holds, nested stacks included. */
export const blockOf = (
  layers: readonly BoardItem[],
  id: string,
  seen: Set<string> = new Set()
): string[] => {
  if (seen.has(id)) {
    return [];
  }
  seen.add(id);
  const item = layers.find((l) => l.id === id);
  const kids = item ? (stackOf(item)?.children ?? []) : [];
  return [id, ...kids.flatMap((kid) => blockOf(layers, kid, seen))];
};

/** The frontmost layer of a block: where "in front of this row" is measured. */
const frontOf = (layers: readonly BoardItem[], id: string): string => {
  const block = new Set(blockOf(layers, id));
  const [front] = layers
    .filter((l) => block.has(l.id))
    .sort((a, b) => b.z - a.z);
  return front?.id ?? id;
};

const withChildren = (stack: BoardItem, children: string[]) => ({
  config: {
    ...stack.config,
    stack: { ...(stackOf(stack) as StackConfig), children },
  },
});

/** The stack a drop puts the layers in, or null for outside every stack. */
const dropParent = (
  layers: readonly BoardItem[],
  drop: LayerDrop
): BoardItem | null => {
  if (drop.kind === "end") {
    return null;
  }
  if (drop.kind === "into") {
    const target = layers.find((l) => l.id === drop.id);
    return target && stackOf(target) ? target : null;
  }
  return holderOf(layers, drop.id);
};

/** Where in a stack's items the dropped layers go. */
const insertAt = (kids: readonly string[], drop: LayerDrop): number => {
  if (drop.kind === "end" || drop.kind === "into") {
    return kids.length;
  }
  const at = kids.indexOf(drop.id);
  if (at < 0) {
    return kids.length;
  }
  return drop.kind === "after" ? at + 1 : at;
};

/** The layer the moved block lands in front of, or null for the very back. */
const frontFor = (
  layers: readonly BoardItem[],
  drop: LayerDrop,
  parent: BoardItem | null,
  block: ReadonlySet<string>
): string | null => {
  if (drop.kind === "end") {
    return null;
  }
  const rest = layers.filter((l) => !block.has(l.id));
  if (drop.kind === "into") {
    return frontOf(rest, parent?.id ?? drop.id);
  }
  if (drop.kind === "before") {
    return frontOf(rest, drop.id);
  }
  // Behind the row: in front of whatever sits just behind its whole block.
  const row = new Set(blockOf(rest, drop.id));
  const backFirst = [...rest].sort((a, b) => a.z - b.z);
  const back = backFirst.findIndex((l) => row.has(l.id));
  return back > 0 ? (backFirst[back - 1]?.id ?? null) : null;
};

/**
 * The changes a drop makes, as patches by id: which stacks hold what, and
 * the stacking order, so the moved layers sit in front of the stack they
 * joined, or where they were dropped outside one. Null when the drop makes
 * no sense (a stack dropped into itself).
 */
export const dropLayers = (
  layers: readonly BoardItem[],
  ids: readonly string[],
  drop: LayerDrop
): Map<string, Partial<BoardItem>> | null => {
  // A layer inside another one being moved goes with it, not on its own.
  const inMoved = new Set(ids.flatMap((id) => blockOf(layers, id).slice(1)));
  const moving = ids.filter((id) => !inMoved.has(id));
  const block = new Set(moving.flatMap((id) => blockOf(layers, id)));

  // Dropped on itself (a click that wandered a few pixels), or into a stack
  // it holds: nothing moves. Landing beside its own row used to send it to
  // the end of its stack.
  if (drop.kind !== "end" && block.has(drop.id)) {
    return null;
  }
  const parent = dropParent(layers, drop);
  if (parent && block.has(parent.id)) {
    return null;
  }

  const patches = new Map<string, Partial<BoardItem>>();
  // Out of every stack they were in…
  for (const layer of layers) {
    const stack = stackOf(layer);
    if (stack?.children.some((id) => moving.includes(id))) {
      patches.set(
        layer.id,
        withChildren(
          layer,
          stack.children.filter((id) => !moving.includes(id))
        )
      );
    }
  }
  // …and into the one they were dropped in, at the place they were dropped.
  if (parent) {
    const before = (patches.get(parent.id)?.config?.stack ??
      stackOf(parent)) as StackConfig;
    const kids = [...before.children];
    kids.splice(Math.min(insertAt(kids, drop), kids.length), 0, ...moving);
    patches.set(parent.id, withChildren(parent, kids));
  }

  // The stacking order: in front of the stack joined, or beside the row.
  const front = frontFor(layers, drop, parent, block);
  const order = moveInStack(
    [...layers],
    [...block],
    front && !block.has(front) ? front : null
  );
  for (const [id, z] of order) {
    const layer = layers.find((l) => l.id === id);
    if (layer && layer.z !== z) {
      patches.set(id, { ...patches.get(id), z });
    }
  }
  return patches;
};
