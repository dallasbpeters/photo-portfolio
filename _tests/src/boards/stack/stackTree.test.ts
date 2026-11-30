import { describe, expect, it } from "vitest";
import { stackOf } from "../../../../config/stackLayout";
import { makeStack } from "../../../../src/boards/stack/stackCommands";
import { dropLayers, layerTree } from "../../../../src/boards/stack/stackTree";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

const text = (id: string, y: number, z: number): BoardItem =>
  ({
    ...BLANK_ITEM,
    body: id,
    height: 20,
    id,
    kind: "text",
    width: 100,
    x: 0,
    y,
    z,
  }) as BoardItem;

/** a and b in a stack; c on its own. */
const board = () => {
  const made = makeStack(
    [text("a", 0, 1), text("b", 40, 2), text("c", 400, 3)],
    ["a", "b"]
  );
  if (!made) {
    throw new Error("no stack");
  }
  return { id: made.id, items: made.items };
};

const apply = (items: BoardItem[], patches: Map<string, Partial<BoardItem>>) =>
  items.map((i) => ({ ...i, ...patches.get(i.id) }));

const kidsOf = (items: BoardItem[], id: string) => {
  const stack = items.find((i) => i.id === id);
  return stack ? stackOf(stack)?.children : undefined;
};

describe("layers list as a tree", () => {
  it("lists a stack as a group with its items under it, in order", () => {
    const { id, items } = board();
    const tree = layerTree(items);
    expect(tree.map((n) => n.item.id)).toEqual(["c", id]);
    expect(tree[1]?.children.map((n) => [n.item.id, n.depth])).toEqual([
      ["a", 1],
      ["b", 1],
    ]);
  });

  it("drops a layer into a stack, in front of the stack's box", () => {
    const { id, items } = board();
    const after = apply(
      items,
      dropLayers(items, ["c"], { id, kind: "into" }) ?? new Map()
    );
    expect(kidsOf(after, id)).toEqual(["a", "b", "c"]);
    const z = (k: string) => after.find((i) => i.id === k)?.z ?? 0;
    expect(z("c")).toBeGreaterThan(z(id));
  });

  it("places a dropped layer between a stack's items", () => {
    const { id, items } = board();
    const after = apply(
      items,
      dropLayers(items, ["c"], { id: "b", kind: "before" }) ?? new Map()
    );
    expect(kidsOf(after, id)).toEqual(["a", "c", "b"]);
  });

  it("takes a layer out of a stack when dropped beside a top row", () => {
    const { id, items } = board();
    const after = apply(
      items,
      dropLayers(items, ["a"], { id: "c", kind: "before" }) ?? new Map()
    );
    expect(kidsOf(after, id)).toEqual(["b"]);
    expect(layerTree(after)[0]?.item.id).toBe("a");
  });

  it("will not drop a stack into itself", () => {
    const { id, items } = board();
    expect(dropLayers(items, [id], { id: "a", kind: "before" })).toBeNull();
  });
});

describe("resizing a stack by hand", () => {
  it("makes the dragged side keep its size", async () => {
    const { sizedByHand } = await import(
      "../../../../src/boards/stack/stackCommands"
    );
    const { id, items } = board();
    const stack = items.find((i) => i.id === id) as BoardItem;
    const patch = sizedByHand(stack, {
      height: stack.height,
      width: stack.width + 100,
    });
    const next = stackOf({ ...stack, ...patch } as BoardItem);
    expect(next?.sizeW).toBe("fixed");
    expect(next?.sizeH).toBeUndefined();
  });
});

describe("a layer dropped on itself", () => {
  it("moves nothing: a click that wandered a few pixels", () => {
    const { items } = board();
    expect(dropLayers(items, ["a"], { id: "a", kind: "after" })).toBeNull();
    expect(dropLayers(items, ["b"], { id: "b", kind: "before" })).toBeNull();
  });
});

describe("a layer two stacks both claim", () => {
  it("is listed once", () => {
    const { id, items } = board();
    const other = makeStack(
      items.filter((i) => i.id === "c"),
      ["c"]
    );
    if (!other) {
      throw new Error("no stack");
    }
    const [second] = other.items.filter((i) => i.id !== "c");
    if (!second) {
      throw new Error("no stack");
    }
    const config = second.config as { stack: { children: string[] } };
    config.stack.children = ["c", "a"];
    const rows = (nodes: ReturnType<typeof layerTree>): string[] =>
      nodes.flatMap((n) => [n.item.id, ...rows(n.children)]);
    const ids = rows(layerTree([...items, second]));
    expect(ids.filter((x) => x === "a")).toHaveLength(1);
    expect(ids).toContain(id);
  });
});
