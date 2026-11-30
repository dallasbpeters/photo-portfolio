import paper from "paper";
import { afterEach, describe, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import {
  cornersOf,
  setShapeStyle,
  shapeStyleOf,
} from "../../../../src/boards/svgEditor/strokeShape";

/** Corner radius, line ends and joins, in a real canvas. */

const BOX = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <rect x="10" y="10" width="40" height="20" fill="#ff0000" stroke="#000"/>
</svg>`;

const CIRCLE = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="30" fill="none" stroke="#000"/>
</svg>`;

let canvas: HTMLCanvasElement | null = null;
let engine: SvgEditorEngine | null = null;

afterEach(() => {
  engine?.destroy();
  canvas?.parentElement?.remove();
  engine = null;
  canvas = null;
});

const open = (svg: string) => {
  canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  const stage = document.createElement("div");
  stage.append(canvas);
  document.body.append(stage);
  engine = new SvgEditorEngine(canvas, svg);
  const [path] = engine.scope.project.getItems({
    class: paper.Path,
  }) as paper.Path[];
  path.selected = true;
  return { e: engine, path };
};

const onlyPath = (e: SvgEditorEngine) =>
  (e.scope.project.getItems({ class: paper.Path }) as paper.Path[])[0];

describe("corner radius", () => {
  it("rounds a box without changing its size, and reads the radius back", () => {
    const { e, path } = open(BOX);
    const before = path.bounds.clone();
    expect(shapeStyleOf(e)?.cornerRadius).toBe(0);
    setShapeStyle(e, { cornerRadius: 5 });
    expect(path.segments).toHaveLength(8);
    expect(path.bounds.equals(before)).toBe(true);
    expect(shapeStyleOf(e)?.cornerRadius).toBeCloseTo(5);
    // A rounded box keeps its corners, so it can be rounded again, or back.
    expect(
      cornersOf(path)?.map((p) => [Math.round(p.x), Math.round(p.y)])
    ).toHaveLength(4);
    setShapeStyle(e, { cornerRadius: 0 });
    expect(path.segments).toHaveLength(4);
  });

  it("never rounds more than half a side", () => {
    const { e } = open(BOX);
    setShapeStyle(e, { cornerRadius: 50 });
    expect(shapeStyleOf(e)?.cornerRadius).toBeCloseTo(10);
  });

  it("stays a rounded box after a turn, a move, and undo", () => {
    const { e, path } = open(BOX);
    setShapeStyle(e, { cornerRadius: 4 });
    path.rotate(30);
    path.position = path.position.add(new paper.Point(7, 3));
    setShapeStyle(e, { cornerRadius: 6 });
    expect(shapeStyleOf(e)?.cornerRadius).toBeCloseTo(6);
    e.undo();
    onlyPath(e).selected = true;
    expect(shapeStyleOf(e)?.cornerRadius).toBeCloseTo(4);
  });

  it("is not offered for a curve", () => {
    const { e } = open(CIRCLE);
    expect(shapeStyleOf(e)?.cornerRadius).toBeNull();
  });
});

describe("line ends and corners", () => {
  it("sets the cap and join, one undo step each", () => {
    const { e, path } = open(BOX);
    expect(shapeStyleOf(e)?.strokeCap).toBe("butt");
    setShapeStyle(e, { strokeCap: "round" });
    setShapeStyle(e, { strokeJoin: "bevel" });
    expect(path.strokeCap).toBe("round");
    expect(path.strokeJoin).toBe("bevel");
    e.undo();
    onlyPath(e).selected = true;
    expect(shapeStyleOf(e)?.strokeJoin).toBe("miter");
    expect(shapeStyleOf(e)?.strokeCap).toBe("round");
  });
});
