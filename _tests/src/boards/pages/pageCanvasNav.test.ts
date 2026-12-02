import { expect, it } from "vitest";
import {
  wheelStep,
  wheelZoom,
} from "../../../../src/boards/pages/pageCanvasNav";

it("keeps wheel zoom in range", () => {
  expect(wheelZoom(1, -100)).toBeCloseTo(Math.E, 5);
  expect(wheelZoom(0.2, 1000)).toBe(0.1);
  expect(wheelZoom(3, -1000)).toBe(4);
});

it("reads a wheel notch in pixels and caps it, so a mouse zooms in steps", () => {
  // A trackpad pinch passes through.
  expect(wheelStep(-4, 0)).toBe(-4);
  // A Chrome mouse notch is ~100px: capped to a modest step.
  expect(wheelStep(-100, 0)).toBe(-30);
  // Firefox counts lines.
  expect(wheelStep(1, 1)).toBe(16);
  expect(wheelStep(3, 1)).toBe(30);
});
