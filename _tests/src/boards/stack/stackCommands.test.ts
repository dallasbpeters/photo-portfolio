import { describe, expect, it } from "vitest";
import { stackOf } from "../../../../config/stackLayout";
import {
  makeStack,
  stacksOnCopies,
} from "../../../../src/boards/stack/stackCommands";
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
    x: 50,
    y,
    z,
  }) as BoardItem;

describe("makeStack", () => {
  it("wraps the chosen items top to bottom, one step under the lowest", () => {
    const other = { ...text("other", 900, 1) };
    const made = makeStack(
      [text("b", 100, 3), text("a", 40, 2), other],
      ["a", "b"]
    );
    if (!made) {
      throw new Error("no stack");
    }
    const stack = made.items.find((i) => i.id === made.id);
    expect(stack && stackOf(stack)?.children).toEqual(["a", "b"]);
    expect(stack?.z).toBe(2);
    expect(made.items.find((i) => i.id === "a")?.z).toBe(3);
    expect(made.items.find((i) => i.id === "other")?.z).toBe(1);
    expect(made.items.find((i) => i.id === "b")?.y).toBe(
      (made.items.find((i) => i.id === "a")?.y ?? 0) + 20 + 12
    );
  });

  it("points a copied stack at the copies", () => {
    const made = makeStack([text("a", 0, 1)], ["a"]);
    const stack = made?.items.find((i) => i.id === made.id) as BoardItem;
    const [copyA, copyS] = stacksOnCopies(
      [text("a", 0, 1), stack],
      [{ ...text("a2", 0, 1) }, { ...stack, id: "s2" }]
    );
    expect(copyA?.id).toBe("a2");
    expect(copyS && stackOf(copyS)?.children).toEqual(["a2"]);
  });
});

describe("which way a new stack runs", () => {
  const wide = (id: string, x: number, y: number): BoardItem =>
    ({
      ...BLANK_ITEM,
      body: id,
      height: 34,
      id,
      kind: "text",
      width: 320,
      x,
      y,
      z: 1,
    }) as BoardItem;

  it("runs down for wide texts one above the other", () => {
    const made = makeStack(
      [wide("a", 200, 200), wide("b", 200, 300)],
      ["a", "b"]
    );
    const stack = made?.items.find((i) => i.id === made.id);
    expect(stack && stackOf(stack)?.direction).toBe("vertical");
    expect(made?.items.find((i) => i.id === "b")?.x).toBe(200);
  });

  it("runs across for items side by side", () => {
    const made = makeStack(
      [wide("a", 0, 200), wide("b", 400, 210)],
      ["a", "b"]
    );
    const stack = made?.items.find((i) => i.id === made.id);
    expect(stack && stackOf(stack)?.direction).toBe("horizontal");
  });
});
