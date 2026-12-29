import paper from "paper";
import { afterEach, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../boards/svgEditor/engine";
import { createTools } from "../../../boards/svgEditor/tools";

/**
 * A handle of the path being edited can be grabbed even where another
 * shape lies over it: the handle is drawn on top, so it is what was aimed at.
 */

const COVERED = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <path d="M10 80 C 10 20, 90 20, 90 80 Z" fill="#ff0000"/>
  <rect x="0" y="0" width="30" height="30" fill="#00ff00"/>
</svg>`;

const event = (point: paper.Point, downPoint = point) =>
  ({
    delta: point.subtract(downPoint),
    downPoint,
    modifiers: { alt: false, shift: false },
    point,
  }) as unknown as paper.ToolEvent;

afterEach(() => {
  document.body.innerHTML = "";
});

it("grabs a handle that lies under another shape", () => {
  const canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  document.body.append(canvas);
  const engine = new SvgEditorEngine(canvas, COVERED);
  const { direct } = createTools(
    engine,
    () => ({ fill: null, stroke: "#000000", strokeWidth: 1 }),
    () => undefined
  );
  const path = (
    engine.scope.project.getItems({ class: paper.Path }) as paper.Path[]
  ).find((p) => p.segments.length === 2) as paper.Path;
  const [first] = path.segments;
  const inside = new paper.Point(50, 70);
  direct.onMouseDown?.(event(inside));
  direct.onMouseUp?.(event(inside));
  direct.onMouseDown?.(event(first.point));
  direct.onMouseUp?.(event(first.point));

  // The handle's tip, (10, 20), sits under the green square.
  const tip = first.point.add(first.handleOut);
  const to = tip.add(new paper.Point(3, 3));
  direct.onMouseDown?.(event(tip));
  direct.onMouseDrag?.(event(to, tip));
  direct.onMouseUp?.(event(to, tip));

  expect(path.selected).toBe(true);
  expect(first.handleOut.x).toBeCloseTo(3);
  expect(first.handleOut.y).toBeCloseTo(-57);
});
