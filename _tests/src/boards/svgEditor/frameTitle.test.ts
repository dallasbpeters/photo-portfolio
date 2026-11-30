import { describe, expect, it } from "vitest";
import { frameTitleOf } from "../../../../src/boards/svgEditor/frameTitle";
import type { BoardItem } from "../../../../src/types";

const box = (
  id: string,
  kind: string,
  x: number,
  y: number,
  size: number,
  body = ""
) => ({ body, height: size, id, kind, width: size, x, y }) as BoardItem;

describe("frameTitleOf", () => {
  it("takes the innermost frame's title", () => {
    const items = [
      box("outer", "frame", 0, 0, 1000, "Brand"),
      box("inner", "frame", 100, 100, 300, "Logo"),
      box("svg", "reference", 150, 150, 100),
    ];
    expect(frameTitleOf("svg", items)).toBe("Logo");
  });

  it("is null outside any frame", () => {
    const items = [
      box("frame", "frame", 0, 0, 100, "Logo"),
      box("svg", "reference", 500, 500, 100),
    ];
    expect(frameTitleOf("svg", items)).toBeNull();
  });
});
