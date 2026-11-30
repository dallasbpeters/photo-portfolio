import { describe, expect, it } from "vitest";
import {
  layoutStacks,
  newStack,
  parseStack,
  type StackConfig,
} from "../../config/stackLayout";

const text = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number
) => ({
  config: null,
  height,
  id,
  kind: "text",
  width,
  x,
  y,
});
const box = (
  id: string,
  stack: Partial<StackConfig> & { children: string[] },
  width = 10
) => ({
  config: {
    fill: null,
    stack: { ...newStack(stack.children), ...stack },
    stroke: "#000",
    strokeWidth: 0,
    tool: "rect",
  },
  height: 10,
  id,
  kind: "drawing",
  width,
  x: 100,
  y: 200,
});

const at = (
  items: { id: string; x: number; y: number; width: number; height: number }[],
  id: string
) => {
  const found = items.find((i) => i.id === id);
  return (
    found && {
      height: found.height,
      width: found.width,
      x: found.x,
      y: found.y,
    }
  );
};

describe("layoutStacks", () => {
  it("stacks text down with gap and padding, and hugs it", () => {
    const items = [
      text("a", 0, 0, 120, 30),
      text("b", 500, 500, 80, 20),
      box(
        "s",
        {
          children: ["a", "b"],
          gap: 10,
          padding: { bottom: 4, left: 8, right: 8, top: 6 },
        },
        136
      ),
    ];
    const out = layoutStacks(items);
    expect(at(out, "a")).toMatchObject({ x: 108, y: 206 });
    expect(at(out, "b")).toMatchObject({ x: 108, y: 246 });
    expect(at(out, "s")).toEqual({
      height: 6 + 30 + 10 + 20 + 4,
      width: 8 + 120 + 8,
      x: 100,
      y: 200,
    });
  });

  it("runs across and centres on the cross axis", () => {
    const items = [
      text("a", 0, 0, 50, 40),
      text("b", 0, 0, 30, 20),
      box("s", {
        align: "center",
        children: ["a", "b"],
        direction: "horizontal",
        gap: 5,
        padding: { bottom: 0, left: 0, right: 0, top: 0 },
      }),
    ];
    const out = layoutStacks(items);
    expect(at(out, "b")).toMatchObject({ x: 155, y: 210 });
    expect(at(out, "s")).toMatchObject({ height: 40, width: 85 });
  });

  it("lays out an inner stack before the outer one stacks it", () => {
    const items = [
      text("a", 0, 0, 40, 10),
      box(
        "inner",
        {
          children: ["a"],
          padding: { bottom: 5, left: 5, right: 5, top: 5 },
        },
        50
      ),
      text("b", 0, 0, 40, 10),
      box("outer", {
        children: ["inner", "b"],
        gap: 0,
        padding: { bottom: 0, left: 0, right: 0, top: 0 },
      }),
    ];
    const out = layoutStacks(items);
    expect(at(out, "inner")).toMatchObject({ height: 20, width: 50 });
    expect(at(out, "b")).toMatchObject({ y: 220 });
  });

  it("stretches text to the inside width and makes it fit its words", () => {
    const out = layoutStacks([
      text("a", 0, 0, 60, 30),
      text("b", 0, 0, 200, 20),
      box(
        "s",
        {
          children: ["a", "b"],
          padding: { bottom: 0, left: 10, right: 10, top: 0 },
        },
        300
      ),
    ]);
    expect(at(out, "a")?.width).toBe(280);
    expect(at(out, "b")?.width).toBe(280);
    expect(at(out, "s")?.width).toBe(300);
    const fit = out.find((i) => i.id === "a")?.config as { autosize?: string };
    expect(fit.autosize).toBe("height");
  });

  it("lets text hug its words in a stack that runs across", () => {
    const out = layoutStacks([
      text("a", 0, 0, 60, 30),
      box("s", { children: ["a"], direction: "horizontal" }),
    ]);
    const fit = out.find((i) => i.id === "a")?.config as { autosize?: string };
    expect(fit.autosize).toBe("both");
    expect(at(out, "a")?.width).toBe(60);
  });

  it("keeps a stack's items in front of its box", () => {
    const out = layoutStacks([
      { ...text("a", 0, 0, 60, 30), z: 1 },
      { ...box("s", { children: ["a"] }, 80), z: 5 },
    ]);
    expect(out.find((i) => i.id === "a")?.z).toBe(6);
  });

  it("keeps a stack's width when it was set by hand, with three items across", () => {
    const shape = (id: string) => ({
      ...text(id, 0, 0, 50, 40),
      kind: "component",
    });
    const out = layoutStacks([
      shape("a"),
      shape("b"),
      shape("c"),
      box(
        "s",
        {
          children: ["a", "b", "c"],
          direction: "horizontal",
          gap: 10,
          justify: "between",
          padding: { bottom: 0, left: 0, right: 0, top: 0 },
          sizeW: "fixed",
        },
        400
      ),
    ]);
    expect(at(out, "s")?.width).toBe(400);
    expect(at(out, "c")?.x).toBe(100 + 350);
    expect(at(out, "b")?.x).toBe(100 + 175);
  });

  it("lets a text hug its words, and an item fill the room left", () => {
    const out = layoutStacks([
      text("t", 0, 0, 80, 20),
      { ...text("f", 0, 0, 50, 20), kind: "component" },
      box(
        "s",
        {
          children: ["t", "f"],
          direction: "horizontal",
          gap: 0,
          items: { f: { w: "fill" }, t: { w: "hug" } },
          padding: { bottom: 0, left: 0, right: 0, top: 0 },
          sizeW: "fixed",
        },
        300
      ),
    ]);
    const fit = out.find((i) => i.id === "t")?.config as { autosize?: string };
    expect(fit.autosize).toBe("both");
    expect(at(out, "t")?.width).toBe(80);
    expect(at(out, "f")?.width).toBe(220);
  });

  it("hugs its words down a stack when set to hug, instead of filling", () => {
    const out = layoutStacks([
      text("t", 0, 0, 80, 20),
      box("s", { children: ["t"], items: { t: { w: "hug" } } }, 400),
    ]);
    expect(at(out, "t")?.width).toBe(80);
    const fit = out.find((i) => i.id === "t")?.config as { autosize?: string };
    expect(fit.autosize).toBe("both");
  });

  it("returns the same array when nothing moves", () => {
    const once = layoutStacks([
      text("a", 0, 0, 10, 10),
      box("s", { children: ["a"] }),
    ]);
    expect(layoutStacks(once)).toBe(once);
  });

  it("drops a deleted child and keeps an item in one stack only", () => {
    const parsed = parseStack({ children: ["a", "a", 7, "gone"] });
    expect(parsed?.children).toEqual(["a", "gone"]);
    const out = layoutStacks([
      text("a", 0, 0, 10, 10),
      box("s1", { children: ["a"] }),
      box("s2", { children: ["a"] }),
    ]);
    expect(at(out, "s2")).toMatchObject({ height: 10, width: 10 });
  });
});
