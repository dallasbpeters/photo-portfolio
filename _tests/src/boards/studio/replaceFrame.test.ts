import { describe, expect, it } from "vitest";
import { replaceFrameLayers } from "../../../../src/boards/studio/replaceFrame";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

const item = (over: Partial<BoardItem>): BoardItem =>
  ({
    ...BLANK_ITEM,
    height: 10,
    width: 10,
    x: 0,
    y: 0,
    z: 1,
    ...over,
  }) as BoardItem;

describe("replaceFrameLayers", () => {
  it("swaps what is inside the frame and keeps the frame itself", () => {
    const frame = item({
      body: "Typography page",
      config: { designed: true },
      height: 900,
      id: "f",
      kind: "frame",
      width: 1600,
      x: 100,
      y: 200,
      z: 0,
    });
    const old = item({ id: "old", kind: "text", x: 150, y: 250 });
    const outside = item({ id: "out", kind: "text", x: 5000, y: 5000 });
    const recipe = {
      image: null,
      size: { h: 1000, w: 1800 },
      tool: "guide-layouts",
      values: { layout: "guide-type" },
    };
    const next = replaceFrameLayers([frame, old, outside], "f", {
      height: 1000,
      items: [item({ body: "New", id: "n", kind: "text", x: 40, y: 60 })],
      recipe,
      title: "ignored",
      width: 1800,
    });
    const ids = next.map((i) => i.id);
    expect(ids).toContain("f");
    expect(ids).toContain("out");
    expect(ids).not.toContain("old");
    const rebuilt = next.find((i) => i.id === "f");
    expect(rebuilt?.body).toBe("Typography page");
    expect([rebuilt?.width, rebuilt?.height]).toEqual([1800, 1000]);
    expect(rebuilt?.config?.studio).toEqual(recipe);
    const added = next.find((i) => i.body === "New");
    expect([added?.x, added?.y]).toEqual([140, 260]);
  });
});
