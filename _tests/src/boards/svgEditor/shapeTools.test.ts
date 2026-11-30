import paper from "paper";
import { afterEach, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import { createTools } from "../../../../src/boards/svgEditor/tools";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect x="150" y="150" width="40" height="40" fill="#2853dd"/></svg>`;

let engine: SvgEditorEngine | null = null;
afterEach(() => {
  engine?.destroy();
  engine = null;
});

const setup = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  document.body.append(canvas);
  engine = new SvgEditorEngine(canvas, SVG);
  const tools = createTools(
    engine,
    () => ({ fill: "#ff5500", stroke: null, strokeWidth: 1 }),
    () => undefined
  );
  return { e: engine, tools };
};

/** Drives a tool's handlers with a drag from `a` to `b`. */
const drag = (tool: paper.Tool, a: paper.Point, b: paper.Point) => {
  const t = tool as unknown as Partial<Record<string, (e: unknown) => void>>;
  const event = (point: paper.Point) => ({
    delta: point.subtract(a),
    downPoint: a,
    modifiers: { alt: false, shift: false },
    point,
  });
  t.onMouseDown?.(event(a));
  t.onMouseDrag?.(event(b));
  t.onMouseUp?.(event(b));
};

it("draws a star, a polygon and a triangle filling the dragged box", () => {
  const { e, tools } = setup();
  for (const name of ["star", "polygon", "triangle"] as const) {
    drag(tools[name], new paper.Point(10, 10), new paper.Point(110, 60));
    const [shape] = e.selectedTop;
    expect(Math.round(shape?.bounds.width ?? 0)).toBe(100);
    expect(Math.round(shape?.bounds.height ?? 0)).toBe(50);
  }
});

it("draws a line in the paint's color, as a stroke", () => {
  const { e, tools } = setup();
  drag(tools.line, new paper.Point(10, 10), new paper.Point(110, 10));
  const [line] = e.selectedTop as paper.Path[];
  expect(line?.strokeColor?.toCSS(true)).toBe("#ff5500");
  expect(line?.fillColor).toBeNull();
});

it("takes a shape's paint onto the selection with the eyedropper", () => {
  const { e, tools } = setup();
  drag(tools.rect, new paper.Point(10, 10), new paper.Point(60, 60));
  const t = tools.eyedropper as unknown as Partial<
    Record<string, (e: unknown) => void>
  >;
  t.onMouseDown?.({ modifiers: {}, point: new paper.Point(170, 170) });
  const [made] = e.selectedTop;
  expect(made?.fillColor?.toCSS(true)).toBe("#2853dd");
});
