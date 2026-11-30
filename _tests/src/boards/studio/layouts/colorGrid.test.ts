import { describe, expect, it } from "vitest";
import {
  gridCells,
  spansOf,
} from "../../../../../src/boards/studio/layouts/colorGrid";

const box = { h: 200, w: 400, x: 0, y: 0 };
const round = (cells: { h: number; w: number; x: number; y: number }[]) =>
  cells.map((c) => [c.x, c.y, c.w, c.h].map(Math.round));

describe("color grid", () => {
  it("reads spans by position, clamped to the columns", () => {
    expect(spansOf("2 1, 9", 4, 4)).toEqual([2, 1, 4, 1]);
    expect(spansOf("", 2, 4)).toEqual([1, 1]);
  });

  it("places spans on the column lines, with the gaps they cross", () => {
    // 4 columns of 85 with gaps of 20: a span of 2 is 85 + 20 + 85.
    const cells = gridCells(box, 4, [2, 1, 1, 1, 1, 1, 1], 20);
    expect(round(cells).slice(0, 4)).toEqual([
      [0, 0, 190, 90],
      [210, 0, 85, 90],
      [315, 0, 85, 90],
      [0, 110, 85, 90],
    ]);
  });

  it("widens a short last row to close it", () => {
    const cells = gridCells(box, 3, [1, 1, 1, 1, 1], 0);
    expect(round(cells).slice(3)).toEqual([
      [0, 100, 200, 100],
      [200, 100, 200, 100],
    ]);
  });
});
