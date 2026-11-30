import paper from "paper";
import { afterEach, describe, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import { rotateZoneAt } from "../../../../src/boards/svgEditor/rotate";
import { createTools } from "../../../../src/boards/svgEditor/tools";

/** Turning the selection with the Select tool, in a real canvas. */

const TWO = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <rect x="20" y="40" width="20" height="20" fill="#ff0000"/>
  <rect x="60" y="40" width="20" height="20" fill="#0000ff"/>
</svg>`;

let canvas: HTMLCanvasElement | null = null;
let engine: SvgEditorEngine | null = null;

const open = () => {
  canvas = document.createElement("canvas");
  canvas.width = 100;
  canvas.height = 100;
  const stage = document.createElement("div");
  stage.append(canvas);
  document.body.append(stage);
  engine = new SvgEditorEngine(canvas, TWO);
  return engine;
};

const toolEvent = (point: paper.Point, downPoint = point, shift = false) =>
  ({
    delta: point.subtract(downPoint),
    downPoint,
    modifiers: { alt: false, shift },
    point,
  }) as unknown as paper.ToolEvent;

/** Where `rect`'s centre is, rounded. */
const centre = (item: paper.Item) => [
  Math.round(item.bounds.center.x),
  Math.round(item.bounds.center.y),
];

afterEach(() => {
  engine?.destroy();
  canvas?.parentElement?.remove();
  engine = null;
  canvas = null;
});

describe("rotating with the Select tool", () => {
  it("turns only from just outside a selected shape's corner", () => {
    const e = open();
    const [red] = e.scope.project.getItems({ class: paper.Path });
    const { zoom } = e.scope.view;
    const outside = new paper.Point(80 + 12 / zoom, 40 - 0);
    expect(rotateZoneAt(e, outside)).toBe(false);
    red.selected = true;
    const nearRed = red.bounds.topLeft.subtract(
      new paper.Point(8 / zoom, 8 / zoom)
    );
    expect(rotateZoneAt(e, nearRed)).toBe(true);
    expect(rotateZoneAt(e, red.bounds.topLeft)).toBe(false);
    expect(rotateZoneAt(e, red.bounds.center)).toBe(false);
  });

  it("turns every selected shape about their joint centre, one undo step", () => {
    const e = open();
    const { select } = createTools(
      e,
      () => ({ fill: null, stroke: "#000000", strokeWidth: 1 }),
      () => undefined
    );
    const [red, blue] = e.scope.project.getItems({
      class: paper.Path,
    }) as paper.Path[];
    red.selected = true;
    blue.selected = true;
    const { zoom } = e.scope.view;
    // Just outside the blue square's top-right corner; the joint centre is (50, 50).
    const down = blue.bounds.topRight.add(new paper.Point(6 / zoom, -6 / zoom));
    const centreOfBoth = new paper.Point(50, 50);
    const radius = down.getDistance(centreOfBoth);
    const angle = down.subtract(centreOfBoth).angle + 92;
    const to = centreOfBoth.add(new paper.Point({ angle, length: radius }));
    select.onMouseDown?.(toolEvent(down));
    // Shift: 92° snaps to 90°.
    select.onMouseDrag?.(toolEvent(to, down, true));
    select.onMouseUp?.(toolEvent(to, down, true));
    expect(centre(red)).toEqual([50, 30]);
    expect(centre(blue)).toEqual([50, 70]);
    e.undo();
    const [r2, b2] = e.scope.project.getItems({ class: paper.Path });
    expect(centre(r2)).toEqual([30, 50]);
    expect(centre(b2)).toEqual([70, 50]);
  });
});
