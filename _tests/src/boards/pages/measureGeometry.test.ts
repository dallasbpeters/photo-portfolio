import { expect, it } from "vitest";
import { measure } from "../../../../src/boards/pages/measureGeometry";

it("measures the gap between apart boxes and the insets of a held one", () => {
  const a = { height: 100, width: 200, x: 40, y: 40 };
  // Apart on both axes: one gap each way, the lines through `a`'s middle.
  expect(measure(a, { height: 100, width: 200, x: 400, y: 200 })).toEqual([
    { length: 160, x1: 240, x2: 400, y1: 90, y2: 90 },
    { length: 60, x1: 140, x2: 140, y1: 140, y2: 200 },
  ]);
  // Inside the page: the four insets.
  expect(
    measure(a, { height: 600, width: 1000, x: 0, y: 0 }).map((m) => m.length)
  ).toEqual([40, 760, 40, 460]);
});

it("leaves out a flush edge, which has no distance to show", () => {
  const a = { height: 100, width: 100, x: 0, y: 0 };
  const lengths = (x: number) =>
    measure(a, { height: 100, width: 100, x, y: 0 }).map((m) => m.length);
  expect(lengths(100)).toEqual([]);
  // Under half a pixel is flush; over it rounds to a pixel.
  expect(lengths(100.4)).toEqual([]);
  expect(lengths(100.6)).toEqual([1]);
});
