import { expect, it } from "vitest";
import { backdropFrame } from "../../../../../src/boards/studio/generators/backdrop";
import { paintBackdrop } from "../../../../../src/boards/studio/generators/backdropGl";
import {
  addedPoint,
  MAX_MESH_POINTS,
  MAX_REACH,
  meshPointsOf,
  meshPointsText,
  parseMeshPoints,
} from "../../../../../src/boards/studio/generators/meshPoints";

const COLORS = ["#ff0000", "#00ff00", "#0000ff"];

it("places one point per color by the seed until any is touched", () => {
  const points = meshPointsOf({ seed: 7 }, COLORS);
  expect(points).toHaveLength(3);
  expect(points.map((p) => p.color)).toEqual(COLORS);
  // The same seed, the same places.
  expect(meshPointsOf({ seed: 7 }, COLORS)).toEqual(points);
});

it("keeps points in the setting, clamped, and reads them back", () => {
  const text = meshPointsText([
    { color: "#112233", reach: 9, x: 1.4, y: 0.25 },
    { color: "#445566", reach: 0.5, x: 0.1, y: -1 },
  ]);
  expect(parseMeshPoints(text)).toEqual([
    { color: "#112233", reach: MAX_REACH, x: 1, y: 0.25 },
    { color: "#445566", reach: 0.5, x: 0.1, y: 0 },
  ]);
  expect(meshPointsOf({ meshPoints: text }, COLORS)).toHaveLength(2);
  expect(parseMeshPoints("nonsense;1,2")).toBeNull();
});

it("adds points in the next color, up to the shader's limit", () => {
  let points = meshPointsOf({ seed: 1 }, COLORS);
  points = addedPoint(points, COLORS, { x: 0.2, y: 0.8 });
  expect(points.at(-1)).toEqual({
    color: "#ff0000",
    reach: 1,
    x: 0.2,
    y: 0.8,
  });
  for (let i = 0; i < 20; i += 1) {
    points = addedPoint(points, COLORS);
  }
  expect(points).toHaveLength(MAX_MESH_POINTS);
});

it("draws a different picture when a point moves or reaches further", () => {
  const draw = (meshPoints: string) => {
    const canvas = paintBackdrop(
      backdropFrame({ grain: false, meshPoints, shape: "mesh" }, COLORS),
      48,
      48
    );
    return canvas?.toDataURL() ?? "";
  };
  const base = draw("0.2,0.2,1,#ff0000;0.8,0.8,1,#0000ff");
  expect(base).not.toBe("");
  expect(draw("0.5,0.2,1,#ff0000;0.8,0.8,1,#0000ff")).not.toBe(base);
  expect(draw("0.2,0.2,3,#ff0000;0.8,0.8,1,#0000ff")).not.toBe(base);
});
