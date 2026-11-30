import paper from "paper";
import { afterEach, describe, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import {
  canJoin,
  joinPoints,
  splitAtPoints,
} from "../../../../src/boards/svgEditor/splitJoin";

/** Cutting paths at picked points and joining picked ends, in a real canvas. */

const SVG = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">${body}</svg>`;

let canvas: HTMLCanvasElement | null = null;
let engine: SvgEditorEngine | null = null;

const open = (body: string) => {
  canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  const stage = document.createElement("div");
  stage.append(canvas);
  document.body.append(stage);
  engine = new SvgEditorEngine(canvas, SVG(body));
  return engine;
};

afterEach(() => {
  engine?.destroy();
  canvas?.parentElement?.remove();
});

const paths = (e: SvgEditorEngine) =>
  e.scope.project.getItems({ class: paper.Path }) as paper.Path[];

/** Picks the point at (x, y), as the Points tool would. */
const pick = (e: SvgEditorEngine, x: number, y: number) => {
  for (const path of paths(e)) {
    for (const s of path.segments) {
      if (s.point.getDistance(new paper.Point(x, y)) < 0.5) {
        path.selected = true;
        for (const other of path.segments) {
          other.selected = other === s ? true : other.selected;
        }
        s.selected = true;
      }
    }
  }
};

const clearPicks = (e: SvgEditorEngine) => {
  for (const path of paths(e)) {
    for (const s of path.segments) {
      s.selected = false;
    }
  }
};

describe("split and join", () => {
  it("opens a closed shape at a point, and one undo puts it back", () => {
    const e = open(
      '<path d="M10 10 L60 10 L60 60 L10 60 Z" fill="none" stroke="#000"/>'
    );
    clearPicks(e);
    pick(e, 60, 10);
    expect(splitAtPoints(e)).toBe(1);
    const [path] = paths(e);
    expect(path?.closed).toBe(false);
    expect(path?.firstSegment.point.equals(new paper.Point(60, 10))).toBe(true);
    expect(path?.lastSegment.point.equals(new paper.Point(60, 10))).toBe(true);
    e.undo();
    expect(paths(e)[0]?.closed).toBe(true);
  });

  it("cuts an open path in two at a middle point", () => {
    const e = open(
      '<path d="M10 10 L60 10 L110 10" fill="none" stroke="#000"/>'
    );
    clearPicks(e);
    pick(e, 60, 10);
    splitAtPoints(e);
    expect(paths(e)).toHaveLength(2);
    expect(paths(e).map((p) => p.segments.length)).toEqual([2, 2]);
  });

  it("joins the picked ends of two paths, end to start", () => {
    const e = open(
      '<path d="M10 10 L50 10" fill="none" stroke="#000"/><path d="M90 50 L70 10" fill="none" stroke="#000"/>'
    );
    clearPicks(e);
    pick(e, 50, 10);
    pick(e, 70, 10);
    expect(canJoin(e)).toBe(true);
    expect(joinPoints(e)).toBe(true);
    expect(paths(e)).toHaveLength(1);
    const [joined] = paths(e);
    expect(joined?.segments.map((s) => [s.point.x, s.point.y])).toEqual([
      [10, 10],
      [50, 10],
      [70, 10],
      [90, 50],
    ]);
  });

  it("closes a path when its own two ends are joined", () => {
    const e = open(
      '<path d="M10 10 L60 10 L60 60" fill="none" stroke="#000"/>'
    );
    clearPicks(e);
    pick(e, 10, 10);
    pick(e, 60, 60);
    joinPoints(e);
    expect(paths(e)[0]?.closed).toBe(true);
  });

  it("won't join a point in the middle of a path", () => {
    const e = open(
      '<path d="M10 10 L60 10 L110 10" fill="none" stroke="#000"/>'
    );
    clearPicks(e);
    pick(e, 10, 10);
    pick(e, 60, 10);
    expect(canJoin(e)).toBe(false);
  });
});
