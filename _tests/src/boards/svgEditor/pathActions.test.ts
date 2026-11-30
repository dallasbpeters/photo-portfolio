import paper from "paper";
import { afterEach, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import {
  makeCompound,
  outlineStroke,
  releaseCompound,
  reversePaths,
  setPointsSmooth,
} from "../../../../src/boards/svgEditor/pathActions";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect x="20" y="20" width="160" height="160" fill="#2853dd"/><rect x="60" y="60" width="80" height="80" fill="#ff5500"/><path d="M10 190 L190 190" stroke="#041045" stroke-width="10" fill="none"/></svg>`;

let engine: SvgEditorEngine | null = null;
const open = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  document.body.append(canvas);
  engine = new SvgEditorEngine(canvas, SVG);
  return engine;
};

afterEach(() => {
  engine?.destroy();
  engine = null;
});

const paths = (e: SvgEditorEngine) =>
  e.root.getItems({ class: paper.Path }) as paper.Path[];

it("makes two squares one compound path with a hole, and releases it", () => {
  const e = open();
  const [outer, inner] = paths(e);
  e.select(outer as paper.Item);
  e.select(inner as paper.Item, true);
  expect(makeCompound(e)).toBe(true);
  const [compound] = e.root.getItems({ class: paper.CompoundPath });
  expect(compound).toBeTruthy();
  // The hole: the middle is not inside the shape.
  expect(compound?.contains(new paper.Point(100, 100))).toBe(false);
  expect(compound?.contains(new paper.Point(30, 30))).toBe(true);
  expect(releaseCompound(e)).toBe(true);
  expect(e.root.getItems({ class: paper.CompoundPath })).toHaveLength(0);
});

it("turns a stroked line into a filled shape as wide as the stroke", () => {
  const e = open();
  const line = paths(e).find((p) => !p.closed) as paper.Path;
  e.select(line);
  expect(outlineStroke(e)).toBe(true);
  const shape = e.selectedTop[0] as paper.Path;
  expect(shape.fillColor?.toCSS(true)).toBe("#041045");
  expect(Math.round(shape.bounds.height)).toBe(10);
});

it("reverses a path, and makes its points smooth", () => {
  const e = open();
  const line = paths(e).find((p) => !p.closed) as paper.Path;
  e.select(line);
  const first = line.firstSegment.point.clone();
  expect(reversePaths(e)).toBe(true);
  expect(line.lastSegment.point.equals(first)).toBe(true);
  // No points selected: nothing to smooth, and no undo step taken.
  expect(setPointsSmooth(e, true)).toBe(false);
});
