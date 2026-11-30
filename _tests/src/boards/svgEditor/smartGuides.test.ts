import paper from "paper";
import { afterEach, describe, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import { createTools } from "../../../../src/boards/svgEditor/tools";

/** Smart guides while the Select tool moves a shape, in a real canvas. */

const TWO = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <rect x="20" y="40" width="20" height="20" fill="#ff0000"/>
  <rect x="60" y="45" width="20" height="20" fill="#0000ff"/>
</svg>`;

let canvas: HTMLCanvasElement | null = null;
let engine: SvgEditorEngine | null = null;

afterEach(() => {
  engine?.destroy();
  canvas?.parentElement?.remove();
  engine = null;
  canvas = null;
});

const open = () => {
  canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  const stage = document.createElement("div");
  stage.append(canvas);
  document.body.append(stage);
  engine = new SvgEditorEngine(canvas, TWO);
  return engine;
};

const toolEvent = (
  point: paper.Point,
  downPoint: paper.Point,
  command = false
) =>
  ({
    delta: point.subtract(downPoint),
    downPoint,
    modifiers: { alt: false, command, shift: false },
    point,
  }) as unknown as paper.ToolEvent;

/** Moves the red square by `by` with the Select tool; returns its top edge. */
const drag = (by: paper.Point, command = false) => {
  const e = open();
  const { select } = createTools(
    e,
    () => ({ fill: null, stroke: "#000000", strokeWidth: 1 }),
    () => undefined
  );
  const [red] = e.scope.project.getItems({ class: paper.Path });
  const down = new paper.Point(30, 50);
  const to = down.add(by);
  select.onMouseDown?.(toolEvent(down, down, command));
  select.onMouseDrag?.(toolEvent(to, down, command));
  const guides = e.scope.project.getItems({
    match: (item: paper.Item) =>
      (item as paper.Item & { guide?: boolean }).guide === true,
  });
  select.onMouseUp?.(toolEvent(to, down, command));
  const left = e.scope.project.getItems({
    match: (item: paper.Item) =>
      (item as paper.Item & { guide?: boolean }).guide === true,
  });
  return { guides: guides.length, left: left.length, top: red.bounds.y };
};

describe("smart guides", () => {
  it("a move near another shape's edge snaps onto it, with a guide", () => {
    const { guides, left, top } = drag(new paper.Point(0, 4.5));
    expect(top).toBeCloseTo(45);
    expect(guides).toBeGreaterThan(0);
    expect(left).toBe(0);
  });

  it("⌘ moves freely", () => {
    const { guides, top } = drag(new paper.Point(0, 4.5), true);
    expect(top).toBeCloseTo(44.5);
    expect(guides).toBe(0);
  });
});
