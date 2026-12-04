import { expect, it } from "vitest";
import {
  dragMove,
  dragResize,
  pageSnapIndex,
} from "../../../../src/boards/pages/canvasSnap";

const before = { height: 100, width: 200, x: 100, y: 100 };
const page = { height: 600, width: 1000 };
const gesture = (dx: number, dy: number, alt: boolean, shift = false) => ({
  alt,
  before,
  dx,
  dy,
  fullHeight: false,
  options: { scale: 1 },
  page,
  shift,
  snap: pageSnapIndex([], page),
});

it("resizes about the middle with ⌥, keeping the centre", () => {
  expect(dragResize(gesture(30, 0, true), "e").box).toEqual({
    height: 100,
    width: 260,
    x: 70,
    y: 100,
  });
  expect(dragResize(gesture(-10, -10, true), "nw").box).toEqual({
    height: 120,
    width: 220,
    x: 90,
    y: 90,
  });
});

it("keeps the centre on both axes with ⌥ and shift on a side handle", () => {
  // Shift locks the aspect, so pulling the right edge grows the height too.
  expect(dragResize(gesture(30, 0, true, true), "e").box).toEqual({
    height: 130,
    width: 260,
    x: 70,
    y: 85,
  });
});

it("resizes from the opposite edge without ⌥", () => {
  expect(dragResize(gesture(30, 0, false), "e").box).toMatchObject({
    width: 230,
    x: 100,
  });
});

it("moves a box past the page's edges without pulling it back", () => {
  expect(dragMove(gesture(-250, 600, false)).box).toMatchObject({
    x: -150,
    y: 700,
  });
  expect(dragResize(gesture(950, 0, false), "e").box).toMatchObject({
    width: 1150,
    x: 100,
  });
});
