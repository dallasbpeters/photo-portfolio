import paper from "paper";
import type { SvgEditorEngine } from "./engine";

/**
 * The drawing tools that make a shape from a drag, the pencil, and the
 * eyedropper. Moved out of tools.ts, which holds the selecting and pen
 * tools and had no room left.
 *
 * - Shapes: drag out a box; the shape fills it. Shift makes it as wide as
 *   tall (a line: held to across, up, down or 45°).
 * - Pencil: draw freehand; the line is smoothed to few points on release.
 * - Eyedropper: click a shape to take its paint onto the selection, or, with
 *   nothing selected, as the paint the next shapes are drawn with.
 */

export type ShapeKind =
  | "rect"
  | "ellipse"
  | "line"
  | "triangle"
  | "polygon"
  | "star";

export interface ToolStyle {
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
}

const POLYGON_SIDES = 6;
const STAR_POINTS = 5;
const STAR_INNER = 0.45;
const SNAP = 45;

export const applyStyle = (item: paper.Item, style: ToolStyle) => {
  item.fillColor = style.fill ? new paper.Color(style.fill) : null;
  item.strokeColor = style.stroke ? new paper.Color(style.stroke) : null;
  item.strokeWidth = style.stroke ? style.strokeWidth : 0;
};

/** A drag's far corner, made square with Shift. */
const cornerOf = (event: paper.ToolEvent): paper.Point => {
  if (!event.modifiers.shift) {
    return event.point;
  }
  const d = event.point.subtract(event.downPoint);
  const side = Math.max(Math.abs(d.x), Math.abs(d.y));
  return event.downPoint.add(
    new paper.Point((Math.sign(d.x) || 1) * side, (Math.sign(d.y) || 1) * side)
  );
};

/** A line's far end, held to the nearest 45° with Shift. */
const lineEnd = (event: paper.ToolEvent): paper.Point => {
  const d = event.point.subtract(event.downPoint);
  if (!event.modifiers.shift || d.isZero()) {
    return event.point;
  }
  const angle = Math.round(d.angle / SNAP) * SNAP;
  return event.downPoint.add(
    new paper.Point({ angle, length: d.length }) as paper.Point
  );
};

/** The shape for a box, before it is painted. */
const shapeIn = (kind: ShapeKind, box: paper.Rectangle): paper.Path => {
  const { center } = box;
  const radius = Math.max(1, Math.min(box.width, box.height) / 2);
  let shape: paper.Path;
  switch (kind) {
    case "rect":
      return new paper.Path.Rectangle(box);
    case "ellipse":
      return new paper.Path.Ellipse(box);
    case "triangle":
      return new paper.Path({
        closed: true,
        segments: [box.topCenter, box.bottomRight, box.bottomLeft],
      });
    case "polygon":
      shape = new paper.Path.RegularPolygon(center, POLYGON_SIDES, radius);
      break;
    default:
      shape = new paper.Path.Star(
        center,
        STAR_POINTS,
        radius,
        radius * STAR_INNER
      );
  }
  // Stretched to the box, so a wide drag makes a wide shape.
  if (box.width > 0 && box.height > 0 && shape.bounds.width > 0) {
    shape.bounds = box;
  }
  return shape;
};

export function shapeTool(
  engine: SvgEditorEngine,
  kind: ShapeKind,
  style: () => ToolStyle
) {
  const { scope } = engine;
  const tool = new scope.Tool();
  let shape: paper.Path | null = null;

  tool.onMouseDown = () => {
    engine.checkpoint();
    scope.project.deselectAll();
  };

  tool.onMouseDrag = (event: paper.ToolEvent) => {
    shape?.remove();
    const paint = style();
    if (kind === "line") {
      shape = new paper.Path.Line(event.downPoint, lineEnd(event));
      // A line is all stroke: drawn in the stroke, or the fill if none.
      shape.strokeColor = new paper.Color(
        paint.stroke ?? paint.fill ?? "#111111"
      );
      shape.strokeWidth = Math.max(1, paint.stroke ? paint.strokeWidth : 2);
    } else {
      shape = shapeIn(
        kind,
        new paper.Rectangle(event.downPoint, cornerOf(event))
      );
      applyStyle(shape, paint);
      if (!(shape.fillColor || shape.strokeColor)) {
        shape.fillColor = new paper.Color("#111111");
      }
    }
    engine.root.addChild(shape);
  };

  tool.onMouseUp = () => {
    if (shape) {
      shape.selected = true;
    }
    shape = null;
    engine.notify();
  };
  return tool;
}

export function pencilTool(engine: SvgEditorEngine, style: () => ToolStyle) {
  const { scope } = engine;
  const tool = new scope.Tool();
  tool.minDistance = 2;
  let path: paper.Path | null = null;

  tool.onMouseDown = (event: paper.ToolEvent) => {
    engine.checkpoint();
    scope.project.deselectAll();
    const paint = style();
    path = new paper.Path();
    path.strokeColor = new paper.Color(paint.stroke ?? paint.fill ?? "#111111");
    path.strokeWidth = Math.max(1, paint.stroke ? paint.strokeWidth : 2);
    path.strokeCap = "round";
    path.strokeJoin = "round";
    engine.root.addChild(path);
    path.add(event.point);
  };

  tool.onMouseDrag = (event: paper.ToolEvent) => {
    path?.add(event.point);
  };

  tool.onMouseUp = () => {
    if (path) {
      if (path.segments.length < 2) {
        path.remove();
      } else {
        // Few points on the same line, so it edits like a drawn path.
        path.simplify(2.5 / scope.view.zoom);
        path.selected = true;
      }
    }
    path = null;
    engine.notify();
  };
  return tool;
}

export function eyedropperTool(engine: SvgEditorEngine) {
  const { scope } = engine;
  const tool = new scope.Tool();
  tool.onMouseDown = (event: paper.ToolEvent) => {
    const hit = scope.project.hitTest(event.point, {
      fill: true,
      stroke: true,
      tolerance: 4 / scope.view.zoom,
    });
    const source = hit?.item;
    if (!source) {
      return;
    }
    const paint = {
      fill: source.fillColor?.toCSS(true) ?? null,
      stroke: source.strokeColor?.toCSS(true) ?? null,
      strokeWidth: source.strokeColor ? source.strokeWidth : 0,
    };
    const targets = engine.selectedTop.filter(
      (item) => item !== source && !item.isAncestor(source)
    );
    if (targets.length > 0) {
      engine.setPaint(paint);
      return;
    }
    // Nothing else selected: the source is picked, so its paint becomes the
    // paint the next shapes are drawn with.
    engine.select(source);
    engine.notify();
  };
  return tool;
}
