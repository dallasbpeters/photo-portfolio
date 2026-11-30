import paper from "paper";
import { afterEach, expect, it } from "vitest";
import {
  moveHandle,
  setHandleMode,
} from "../../../../src/boards/svgEditor/handleMode";

paper.setup(document.createElement("canvas"));

const point = () =>
  new paper.Segment(
    new paper.Point(50, 50),
    new paper.Point(-10, 0),
    new paper.Point(10, 0)
  );

afterEach(() => setHandleMode("together"));

it("moves both handles together, mirrored, by default", () => {
  const segment = point();
  moveHandle(segment, "handle-out", new paper.Point(0, 10), false);
  expect(segment.handleOut.equals(new paper.Point(10, 10))).toBe(true);
  expect(segment.handleIn.equals(new paper.Point(-10, -10))).toBe(true);
});

it("moves one handle alone when set to independent", () => {
  setHandleMode("independent");
  const segment = point();
  moveHandle(segment, "handle-out", new paper.Point(0, 10), false);
  expect(segment.handleOut.equals(new paper.Point(10, 10))).toBe(true);
  expect(segment.handleIn.equals(new paper.Point(-10, 0))).toBe(true);
});

it("does the opposite for one drag with Alt", () => {
  const segment = point();
  moveHandle(segment, "handle-in", new paper.Point(0, 10), true);
  expect(segment.handleOut.equals(new paper.Point(10, 0))).toBe(true);
});
