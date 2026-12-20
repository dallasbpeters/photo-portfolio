import { afterEach, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import {
  handleAnchor,
  scaleSelectionTo,
  selectionBox,
} from "../../../../src/boards/svgEditor/scale";

/** A group's box scaled by its handles: a corner both ways, a side one way. */

const TWO = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect x="10" y="10" width="20" height="20"/><rect x="40" y="40" width="20" height="20"/></svg>`;

let canvas: HTMLCanvasElement | null = null;
afterEach(() => canvas?.remove());

const grouped = () => {
  canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  document.body.append(canvas);
  const engine = new SvgEditorEngine(canvas, TWO);
  engine.selectAll();
  engine.group();
  return engine;
};

it("stretches a group one way from a side, keeping the other", () => {
  const engine = grouped();
  const start = selectionBox(engine);
  if (!start) {
    throw new Error("nothing selected");
  }
  const { axis, from } = handleAnchor(start, "rightCenter");
  expect(axis).toBe("x");
  scaleSelectionTo(engine, {
    axis,
    from,
    point: new engine.scope.Point(start.left + start.width * 2, 0),
    shift: false,
    start,
  });
  const after = selectionBox(engine);
  expect(after?.width).toBeCloseTo(start.width * 2);
  expect(after?.height).toBeCloseTo(start.height);
  expect(after?.left).toBeCloseTo(start.left);
});

it("scales a group from a corner, the opposite corner staying put", () => {
  const engine = grouped();
  const start = selectionBox(engine);
  if (!start) {
    throw new Error("nothing selected");
  }
  const { axis, from } = handleAnchor(start, "bottomRight");
  expect(axis).toBeNull();
  scaleSelectionTo(engine, {
    axis,
    from,
    point: start.topLeft.add(
      new engine.scope.Point(start.width * 1.5, start.height * 1.5)
    ),
    shift: false,
    start,
  });
  const after = selectionBox(engine);
  expect(after?.width).toBeCloseTo(start.width * 1.5);
  expect(after?.topLeft.x).toBeCloseTo(start.topLeft.x);
  expect(after?.topLeft.y).toBeCloseTo(start.topLeft.y);
});
