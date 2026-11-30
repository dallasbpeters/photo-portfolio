import { describe, expect, it } from "vitest";
import {
  layoutStacks,
  newStack,
  type StackConfig,
} from "../../config/stackLayout";

/**
 * Text set to Fill in an auto layout gets the room: in a row that would
 * otherwise hug, and in a row that its column stretches across.
 */

const box = (
  id: string,
  kind: string,
  width: number,
  height: number,
  config: Record<string, unknown> | null = null
) => ({ config, height, id, kind, width, x: 0, y: 0 });

const stack = (
  id: string,
  width: number,
  config: Partial<StackConfig> & { children: string[] }
) =>
  box(id, "drawing", width, 40, {
    stack: {
      ...newStack(config.children),
      gap: 8,
      padding: { bottom: 0, left: 0, right: 0, top: 0 },
      ...config,
    },
  });

const widthOf = (items: { id: string; width: number }[], id: string) =>
  items.find((i) => i.id === id)?.width;

describe("text set to fill", () => {
  it("takes the room left in a row that would hug", () => {
    const laid = layoutStacks([
      stack("row", 400, {
        children: ["num", "title"],
        direction: "horizontal",
        items: { title: { w: "fill" } },
      }),
      box("num", "text", 30, 20),
      box("title", "text", 60, 20),
    ]);
    expect(widthOf(laid, "row")).toBe(400);
    expect(widthOf(laid, "title")).toBe(400 - 30 - 8);
  });

  it("takes the room in a row its column stretches across", () => {
    const laid = layoutStacks([
      stack("card", 500, {
        children: ["row"],
        items: { row: { w: "fill" } },
        sizeW: "fixed",
      }),
      stack("row", 100, {
        children: ["num", "title"],
        direction: "horizontal",
        items: { title: { w: "fill" } },
      }),
      box("num", "text", 30, 20),
      box("title", "text", 60, 20),
    ]);
    expect(widthOf(laid, "row")).toBe(500);
    expect(widthOf(laid, "title")).toBe(500 - 30 - 8);
  });

  it("leaves a row with nothing filling to hug", () => {
    const laid = layoutStacks([
      stack("row", 400, {
        children: ["a", "b"],
        direction: "horizontal",
      }),
      box("a", "text", 30, 20),
      box("b", "text", 60, 20),
    ]);
    expect(widthOf(laid, "row")).toBe(30 + 8 + 60);
  });
});
