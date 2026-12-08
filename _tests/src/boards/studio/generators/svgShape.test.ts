import { expect, it } from "vitest";
import { shapesTool } from "../../../../../src/boards/studio/generators/shapes";
import {
  svgUnit,
  times,
} from "../../../../../src/boards/studio/generators/svgShape";
import { defaultsOf } from "../../../../../src/boards/studio/tools";

const MARK =
  '<svg viewBox="0 0 20 10"><rect x="0" y="0" width="20" height="10" fill="red"/><circle cx="5" cy="5" r="2"/></svg>';

it("makes every outline in an SVG one path, centred on the unit shape", () => {
  const unit = svgUnit(MARK);
  expect(unit?.d).toContain("M0 0H20V10H0Z");
  expect(unit?.d).toContain("A2 2");
  // 20 wide: two units across, its centre (10, 5) at the origin.
  expect(unit?.m).toEqual([0.1, 0, 0, 0.1, -1, -0.5]);
});

it("has no shape for an SVG with nothing to draw", () => {
  expect(svgUnit('<svg viewBox="0 0 1 1"><g/></svg>')).toBeNull();
});

it("applies one matrix after another", () => {
  expect(times([2, 0, 0, 2, 10, 0], [1, 0, 0, 1, 3, 4])).toEqual([
    2, 0, 0, 2, 16, 8,
  ]);
});

it("repeats a picked SVG in the Shapes tool, in the tool's colors", () => {
  const values = {
    ...defaultsOf(shapesTool.params),
    count: 3,
    shape: "svg",
    svg: MARK,
  };
  const ctx = { height: 400, image: null, palette: ["#123456"], width: 400 };
  const doc = shapesTool.render(values, ctx);
  const paths = [
    ...new DOMParser()
      .parseFromString(doc, "image/svg+xml")
      .querySelectorAll("path"),
  ].filter((p) => p.getAttribute("d")?.includes("H20V10"));
  expect(paths.length).toBeGreaterThanOrEqual(3);
  expect(doc).not.toContain("red");
});

it("draws no shapes for SVG until one is picked", () => {
  const values = { ...defaultsOf(shapesTool.params), shape: "svg" };
  const ctx = { height: 100, image: null, palette: ["#123456"], width: 100 };
  expect(shapesTool.render(values, ctx)).not.toContain("H20V10");
});
