import { describe, expect, it } from "vitest";
import { chainOf, pickTarget } from "../../../../src/boards/creative/pickLevel";
import { makeStack } from "../../../../src/boards/stack/stackCommands";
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

/** A card (picture and caption) inside a grid, and a loose line beside it. */
const board = () => {
  const card = makeStack(
    [text("pic", 0, 1), text("cap", 40, 2)],
    ["pic", "cap"]
  );
  if (!card) {
    throw new Error("no card");
  }
  const grid = makeStack([...card.items, text("loose", 400, 9)], [card.id]);
  if (!grid) {
    throw new Error("no grid");
  }
  return { card: card.id, grid: grid.id, items: grid.items };
};

describe("picking in an auto layout", () => {
  it("lists a layer and the auto layouts around it, innermost first", () => {
    const { card, grid, items } = board();
    expect(chainOf(items, "pic")).toEqual(["pic", card, grid]);
  });

  it("picks the outermost auto layout first in group mode", () => {
    const { grid, items } = board();
    expect(pickTarget(items, "pic", [], "group")).toBe(grid);
  });

  it("goes one level in with each click inside what is picked", () => {
    const { card, grid, items } = board();
    expect(pickTarget(items, "pic", [grid], "group")).toBe(card);
    expect(pickTarget(items, "pic", [card], "group")).toBe("pic");
    expect(pickTarget(items, "cap", ["pic"], "group")).toBe("cap");
  });

  it("picks the layer itself in layer mode", () => {
    const { items } = board();
    expect(pickTarget(items, "pic", [], "layer")).toBe("pic");
  });

  it("picks a loose layer as it is", () => {
    const { items } = board();
    expect(pickTarget(items, "loose", [], "group")).toBe("loose");
  });
});
