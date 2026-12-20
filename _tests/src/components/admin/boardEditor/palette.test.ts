import { describe, expect, it, vi } from "vitest";
import type { InsertAction } from "../../../../../src/boards/panels/InsertPalette";
import { choosePaletteAction } from "../../../../../src/components/admin/boardEditor/palette";

/** Each insert palette choice reaches the board action it names, and only that one. */

const handlers = () => ({
  addFrame: vi.fn(),
  addKitNode: vi.fn(),
  addNode: vi.fn(),
  addShader: vi.fn(),
  addWritable: vi.fn(),
  openPicker: vi.fn(),
  placeRecipe: vi.fn(),
});

const calls = (h: ReturnType<typeof handlers>) =>
  Object.fromEntries(
    Object.entries(h)
      .filter(([, fn]) => fn.mock.calls.length > 0)
      .map(([name, fn]) => [name, fn.mock.calls])
  );

describe("choosePaletteAction", () => {
  it.each<[InsertAction, Record<string, unknown[][]>]>([
    [{ kind: "recipe", recipeId: "r1" }, { placeRecipe: [["r1"]] }],
    [{ componentId: "c1", kind: "component" }, { addKitNode: [["c1"]] }],
    [{ kind: "writable", writable: "note" }, { addWritable: [["note"]] }],
    [{ kind: "frame" }, { addFrame: [[]] }],
    [{ kind: "node", nodeType: "browser" }, { addNode: [["browser"]] }],
    [{ kind: "shader", name: "Grain" }, { addShader: [["Grain"]] }],
    [{ kind: "images" }, { openPicker: [[]] }],
    [{ kind: "studio", toolId: "t1" }, { openPicker: [[]] }],
  ])("%o", (action, expected) => {
    const h = handlers();
    choosePaletteAction(action, h);
    expect(calls(h)).toEqual(expected);
  });
});
