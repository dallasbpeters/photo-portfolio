import paper from "paper";
import { afterEach, describe, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import {
  addPointAt,
  insertSpotAt,
} from "../../../../src/boards/svgEditor/pathPoints";
import { createTools } from "../../../../src/boards/svgEditor/tools";

/**
 * Adding a point to a path already drawn, in a real canvas: where a click
 * adds one, that the shape stays as it was, and that undo takes it away.
 */

const SQUARE = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <rect x="10" y="10" width="40" height="40" fill="#ff0000"/>
</svg>`;

const CIRCLE = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="30" fill="none" stroke="#000" stroke-width="2"/>
</svg>`;

/** The middle of the square's top edge. */
const ON_TOP_EDGE = new paper.Point(30, 10);

let canvas: HTMLCanvasElement | null = null;
let engine: SvgEditorEngine | null = null;

const open = (svg: string) => {
  canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  const stage = document.createElement("div");
  stage.append(canvas);
  document.body.append(stage);
  engine = new SvgEditorEngine(canvas, svg);
  return engine;
};

const onlyPath = (e: SvgEditorEngine): paper.Path => {
  const [path] = e.scope.project.getItems({
    class: paper.Path,
  }) as paper.Path[];
  return path;
};

const corners = (path: paper.Path) =>
  path.segments.map(({ point }) => [
    Math.round(point.x * 100) / 100,
    Math.round(point.y * 100) / 100,
  ]);

/** A pointer event as a paper.js tool receives it, in project units. */
const toolEvent = (
  point: paper.Point,
  downPoint = point,
  modifiers: Partial<Record<"alt" | "shift", boolean>> = {}
) =>
  ({
    delta: point.subtract(downPoint),
    downPoint,
    modifiers: { alt: false, shift: false, ...modifiers },
    point,
  }) as unknown as paper.ToolEvent;

afterEach(() => {
  engine?.destroy();
  canvas?.parentElement?.remove();
  engine = null;
  canvas = null;
});

describe("insertSpotAt", () => {
  it("finds the selected path's outline, and only the selected one", () => {
    const e = open(SQUARE);
    expect(insertSpotAt(e, ON_TOP_EDGE)).toBeNull();
    expect(insertSpotAt(e, ON_TOP_EDGE, true)?.path).toBe(onlyPath(e));
    onlyPath(e).selected = true;
    expect(insertSpotAt(e, ON_TOP_EDGE)?.path).toBe(onlyPath(e));
  });

  it("leaves a press on an existing point, or off the outline, alone", () => {
    const e = open(SQUARE);
    onlyPath(e).selected = true;
    expect(insertSpotAt(e, new paper.Point(10, 10))).toBeNull();
    expect(insertSpotAt(e, new paper.Point(30, 30))).toBeNull();
    expect(insertSpotAt(e, new paper.Point(80, 80))).toBeNull();
  });
});

describe("addPointAt", () => {
  it("adds a point on a straight edge, the shape as it was", () => {
    const e = open(SQUARE);
    const path = onlyPath(e);
    path.selected = true;
    const before = path.bounds.clone();
    const spot = insertSpotAt(e, ON_TOP_EDGE);
    expect(spot).not.toBeNull();
    const added = spot ? addPointAt(e, spot) : null;
    expect(path.segments).toHaveLength(5);
    expect(added?.point.y).toBeCloseTo(10);
    expect(added?.point.x).toBeCloseTo(30);
    expect(path.bounds.equals(before)).toBe(true);
    expect(path.segments.filter((s) => s.selected)).toEqual([added]);
  });

  it("splits a curve without bending it", () => {
    const e = open(CIRCLE);
    const path = onlyPath(e);
    path.selected = true;
    const { length } = path;
    const area = Math.abs(path.area);
    const count = path.segments.length;
    const spot = insertSpotAt(
      e,
      new paper.Point(50 + 30 * Math.SQRT1_2, 50 - 30 * Math.SQRT1_2)
    );
    expect(spot).not.toBeNull();
    const added = spot ? addPointAt(e, spot) : null;
    expect(path.segments).toHaveLength(count + 1);
    expect(added?.point.getDistance(new paper.Point(50, 50))).toBeCloseTo(
      30,
      1
    );
    expect(path.length).toBeCloseTo(length, 3);
    expect(Math.abs(path.area)).toBeCloseTo(area, 3);
  });

  it("is one undo step, and redo puts it back", () => {
    const e = open(SQUARE);
    const path = onlyPath(e);
    path.selected = true;
    const spot = insertSpotAt(e, ON_TOP_EDGE);
    if (spot) {
      addPointAt(e, spot);
    }
    expect(onlyPath(e).segments).toHaveLength(5);
    e.undo();
    expect(onlyPath(e).segments).toHaveLength(4);
    expect(e.canUndo).toBe(false);
    e.redo();
    expect(onlyPath(e).segments).toHaveLength(5);
  });
});

describe("the Points tool", () => {
  const tools = (e: SvgEditorEngine) =>
    createTools(
      e,
      () => ({ fill: null, stroke: "#000000", strokeWidth: 1 }),
      () => undefined
    );

  it("a click on the outline adds a point, a drag moves it, one undo removes both", () => {
    const e = open(SQUARE);
    const { direct } = tools(e);
    const original = corners(onlyPath(e));
    // The first click picks the path; the second, on its edge, adds a point.
    direct.onMouseDown?.(toolEvent(new paper.Point(30, 30)));
    direct.onMouseUp?.(toolEvent(new paper.Point(30, 30)));
    direct.onMouseDown?.(toolEvent(ON_TOP_EDGE));
    expect(onlyPath(e).segments).toHaveLength(5);
    const dragTo = ON_TOP_EDGE.add(new paper.Point(0, -8));
    direct.onMouseDrag?.(toolEvent(dragTo, ON_TOP_EDGE));
    direct.onMouseUp?.(toolEvent(dragTo, ON_TOP_EDGE));
    const moved = onlyPath(e).segments.find((s) => s.selected);
    expect(moved?.point.x).toBeCloseTo(30);
    expect(moved?.point.y).toBeCloseTo(2);
    e.undo();
    expect(corners(onlyPath(e))).toEqual(original);
  });

  it("Delete still removes the point just added", () => {
    const e = open(SQUARE);
    const { direct } = tools(e);
    onlyPath(e).selected = true;
    direct.onMouseDown?.(toolEvent(ON_TOP_EDGE));
    direct.onMouseUp?.(toolEvent(ON_TOP_EDGE));
    expect(onlyPath(e).segments).toHaveLength(5);
    direct.onKeyDown?.({ key: "delete" } as paper.KeyEvent);
    expect(onlyPath(e).segments).toHaveLength(4);
  });

  it("with Alt, adds to a path that is not selected", () => {
    const e = open(SQUARE);
    const { direct } = tools(e);
    direct.onMouseDown?.(toolEvent(ON_TOP_EDGE, ON_TOP_EDGE, { alt: true }));
    expect(onlyPath(e).segments).toHaveLength(5);
  });
});

describe("several paths with the Points tool", () => {
  const TWO = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <rect x="10" y="10" width="30" height="30" fill="#ff0000"/>
  <rect x="60" y="60" width="30" height="30" fill="#0000ff"/>
</svg>`;

  it("Shift-click adds a path, and a drag moves them together", () => {
    const e = open(TWO);
    const { direct } = createTools(
      e,
      () => ({ fill: null, stroke: "#000000", strokeWidth: 1 }),
      () => undefined
    );
    const [red, blue] = e.scope.project.getItems({
      class: paper.Path,
    }) as paper.Path[];
    const press = new paper.Point(25, 25);
    direct.onMouseDown?.(toolEvent(press));
    direct.onMouseUp?.(toolEvent(press));
    const shiftAt = new paper.Point(75, 75);
    direct.onMouseDown?.(toolEvent(shiftAt, shiftAt, { shift: true }));
    direct.onMouseUp?.(toolEvent(shiftAt, shiftAt, { shift: true }));
    expect(red.selected && blue.selected).toBe(true);
    const to = shiftAt.add(new paper.Point(5, 0));
    direct.onMouseDown?.(toolEvent(shiftAt));
    direct.onMouseDrag?.(toolEvent(to, shiftAt));
    expect(red.bounds.x).toBeCloseTo(15);
    expect(blue.bounds.x).toBeCloseTo(65);
  });
});

describe("the Pen", () => {
  it("adds a point to the selected path instead of starting a new one", () => {
    const e = open(SQUARE);
    const { pen } = createTools(
      e,
      () => ({ fill: null, stroke: "#000000", strokeWidth: 1 }),
      () => undefined
    );
    onlyPath(e).selected = true;
    pen.onMouseDown?.(toolEvent(ON_TOP_EDGE));
    pen.onMouseUp?.(toolEvent(ON_TOP_EDGE));
    expect(e.scope.project.getItems({ class: paper.Path })).toHaveLength(1);
    expect(onlyPath(e).segments).toHaveLength(5);
  });
});
