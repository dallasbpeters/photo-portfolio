import paper from "paper";
import { afterEach, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import { createTools } from "../../../../src/boards/svgEditor/tools";

/**
 * Picking several paths at once with the Select tool when the drawing has a
 * background behind everything, as most do: a drag that starts on the
 * background draws a selection box, and the box takes the paths, not the
 * background.
 */

const DRAWING = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <rect x="0" y="0" width="100" height="100" fill="#eeeeee"/>
  <path d="M20 20H40V40H20Z" fill="#ff0000"/>
  <path d="M50 20H70V40H50Z" fill="#0000ff"/>
  <path d="M20 70H30V80H20Z" fill="#00aa00"/>
</svg>`;

let engine: SvgEditorEngine | null = null;

afterEach(() => {
  const canvas = engine?.scope.view.element;
  engine?.destroy();
  canvas?.parentElement?.remove();
  engine = null;
});

const open = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  const stage = document.createElement("div");
  stage.append(canvas);
  document.body.append(stage);
  engine = new SvgEditorEngine(canvas, DRAWING);
  const { select } = createTools(
    engine,
    () => ({ fill: null, stroke: "#000000", strokeWidth: 1 }),
    () => undefined
  );
  return { e: engine, select };
};

const event = (point: paper.Point, downPoint: paper.Point) =>
  ({
    delta: point.subtract(downPoint),
    downPoint,
    modifiers: { alt: false, command: true, shift: false },
    point,
  }) as unknown as paper.ToolEvent;

const fills = (items: paper.Item[]) =>
  items.map((i) => (i.fillColor as paper.Color | null)?.toCSS(true)).sort();

it("a drag from the background boxes the paths, not the background", () => {
  const { e, select } = open();
  const down = new paper.Point(10, 10);
  const to = new paper.Point(75, 45);
  select.onMouseDown?.(event(down, down));
  select.onMouseDrag?.(event(to, down));
  select.onMouseUp?.(event(to, down));
  expect(fills(e.selectedTop)).toEqual(["#0000ff", "#ff0000"]);
});

it("the boxed paths then move together, and the background stays", () => {
  const { e, select } = open();
  const box = [new paper.Point(10, 10), new paper.Point(75, 45)] as const;
  select.onMouseDown?.(event(box[0], box[0]));
  select.onMouseDrag?.(event(box[1], box[0]));
  select.onMouseUp?.(event(box[1], box[0]));
  const down = new paper.Point(30, 30);
  const to = new paper.Point(40, 40);
  select.onMouseDown?.(event(down, down));
  select.onMouseDrag?.(event(to, down));
  select.onMouseUp?.(event(to, down));
  const [bg, red, blue, green] = e.scope.project.getItems({
    class: paper.Path,
  });
  expect(bg?.bounds.topLeft.x).toBeCloseTo(0);
  expect(red?.bounds.x).toBeCloseTo(30);
  expect(blue?.bounds.x).toBeCloseTo(60);
  expect(green?.bounds.x).toBeCloseTo(20);
});

it("a click on the background still selects it", () => {
  const { e, select } = open();
  const at = new paper.Point(10, 10);
  select.onMouseDown?.(event(at, at));
  select.onMouseUp?.(event(at, at));
  expect(fills(e.selectedTop)).toEqual(["#eeeeee"]);
});
