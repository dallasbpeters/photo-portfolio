import paper from "paper";
import type { SvgEditorEngine } from "./engine";
import {
  addPointAt,
  hideAddCueOnOtherTools,
  insertSpotAt,
  selectedPaths,
  showAddCue,
} from "./pathPoints";
import { rotateZoneAt, showRotateCue, startRotation } from "./rotate";
import { startGuidedMove } from "./smartGuides";

/**
 * The pointer tools, each a paper.js Tool on the engine's scope:
 *
 * - select: click picks the outermost item (shift adds), drag moves it, a
 *   corner handle scales it from the opposite corner (shift keeps the
 *   proportions), just outside a corner turns it (rotate.ts), a drag on
 *   empty space draws a selection box. Moves snap to smart guides
 *   (smartGuides.ts); ⌘ or Ctrl moves freely.
 * - direct: picks one path and its points; drag a point or a handle, click
 *   the path's outline to add a point (pathPoints.ts), double-click a point
 *   for smooth or corner, Delete removes the selected points.
 * - pen: click for a corner, drag for a curve; click the first point to
 *   close the shape, Enter or Escape to leave it open.
 * - rect / ellipse: drag out a shape (shift for a square or a circle).
 */

export type ToolName =
  | "select"
  | "direct"
  | "pen"
  | "rect"
  | "ellipse"
  | "text";

export interface ToolStyle {
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
}

const OPPOSITE: Record<string, string> = {
  "bottom-left": "topRight",
  "bottom-right": "topLeft",
  "top-left": "bottomRight",
  "top-right": "bottomLeft",
};

const hitOptions = (scope: paper.PaperScope, extra = {}) => ({
  fill: true,
  stroke: true,
  tolerance: 4 / scope.view.zoom,
  ...extra,
});

const applyStyle = (item: paper.Item, style: ToolStyle) => {
  item.fillColor = style.fill ? new paper.Color(style.fill) : null;
  item.strokeColor = style.stroke ? new paper.Color(style.stroke) : null;
  item.strokeWidth = style.stroke ? style.strokeWidth : 0;
};

const MIN_SCALE_SIZE = 1e-3;

/**
 * A drag turned into steps. With Shift the whole drag, from where it
 * started, is held to the nearest of across, up and down, or 45°, as in
 * any drawing app; letting go of Shift mid-drag frees it again.
 */
export const createDragSteps = () => {
  let applied = new paper.Point(0, 0);
  const lock = (v: paper.Point): paper.Point => {
    if (v.isZero()) {
      return v;
    }
    const angle = Math.round(v.angle / 45) * 45;
    const dir = new paper.Point({ angle, length: 1 });
    return dir.multiply(v.x * dir.x + v.y * dir.y);
  };
  return {
    /** Starts a new drag. */
    reset() {
      applied = new paper.Point(0, 0);
    },
    /** How far to move now, so the total is where the drag says. */
    step(event: paper.ToolEvent): paper.Point {
      const raw = event.point.subtract(event.downPoint);
      const total = event.modifiers.shift ? lock(raw) : raw;
      const step = total.subtract(applied);
      applied = total;
      return step;
    },
  };
};

/** The box from the fixed corner to the pointer; shift keeps the proportions. */
const scaleTarget = (
  event: paper.ToolEvent,
  from: paper.Point,
  start: paper.Rectangle
): paper.Rectangle => {
  const d = event.point.subtract(from);
  if (!event.modifiers.shift || start.width === 0 || start.height === 0) {
    return new paper.Rectangle(from, event.point);
  }
  const factor = Math.max(
    Math.abs(d.x) / start.width,
    Math.abs(d.y) / start.height
  );
  const corner = from.add(
    new paper.Point(
      (Math.sign(d.x) || 1) * start.width * factor,
      (Math.sign(d.y) || 1) * start.height * factor
    )
  );
  return new paper.Rectangle(from, corner);
};

const scaleSelection = (
  engine: SvgEditorEngine,
  event: paper.ToolEvent,
  from: paper.Point,
  start: paper.Rectangle
) => {
  const items = engine.selectedTop;
  const [first, ...rest] = items;
  if (!first) {
    return;
  }
  let current = first.bounds;
  for (const item of rest) {
    current = current.unite(item.bounds);
  }
  const target = scaleTarget(event, from, start);
  if (
    current.width < MIN_SCALE_SIZE ||
    current.height < MIN_SCALE_SIZE ||
    target.width < MIN_SCALE_SIZE ||
    target.height < MIN_SCALE_SIZE
  ) {
    return;
  }
  const sx = target.width / current.width;
  const sy = target.height / current.height;
  for (const item of items) {
    item.scale(sx, sy, from);
  }
};

const drawMarquee = (
  scope: paper.PaperScope,
  event: paper.ToolEvent
): paper.Path => {
  const box = new paper.Path.Rectangle(
    new paper.Rectangle(event.downPoint, event.point)
  );
  const unit = 1 / scope.view.zoom;
  box.strokeColor = new paper.Color("#041045");
  box.strokeWidth = unit;
  box.dashArray = [4 * unit, 4 * unit];
  box.fillColor = null;
  return box;
};

type Grab =
  | { kind: "point"; segment: paper.Segment }
  | { kind: "handle-in" | "handle-out"; segment: paper.Segment }
  | { kind: "path"; path: paper.Path | paper.CompoundPath };

/** What a press on `hit` in `path` takes hold of, with the direct tool. */
const grabFor = (
  engine: SvgEditorEngine,
  hit: paper.HitResult,
  path: paper.Path | paper.CompoundPath,
  event: paper.ToolEvent
): Grab | null => {
  if (hit.type === "segment") {
    // A press on a point already selected keeps the others, so the whole
    // selection can be dragged; on another point it starts a new selection.
    if (!(event.modifiers.shift || hit.segment.selected)) {
      for (const segment of selectedSegments(engine.scope.project)) {
        segment.selected = false;
      }
    }
    hit.segment.selected = true;
    return { kind: "point", segment: hit.segment };
  }
  if (hit.type === "handle-in" || hit.type === "handle-out") {
    return { kind: hit.type, segment: hit.segment };
  }
  return { kind: "path", path };
};

/** Moves one handle; the other follows mirrored unless Alt breaks them. */
const dragHandle = (
  segment: paper.Segment,
  side: "handle-in" | "handle-out",
  event: paper.ToolEvent
) => {
  const moved = side === "handle-in" ? "handleIn" : "handleOut";
  const other = side === "handle-in" ? "handleOut" : "handleIn";
  segment[moved] = segment[moved].add(event.delta);
  if (!(event.modifiers.alt || segment[other].isZero())) {
    segment[other] = segment[moved].multiply(-1);
  }
};

/** Every selected point in the document, in every path. */
export const selectedSegments = (project: paper.Project): paper.Segment[] =>
  (project.getItems({ class: paper.Path }) as paper.Path[]).flatMap((path) =>
    path.segments.filter((segment) => segment.selected)
  );

/** The points inside `box`, in every path under `root`, selected. */
export const selectPointsIn = (root: paper.Item, box: paper.Rectangle) => {
  const paths = root.getItems({ class: paper.Path }) as paper.Path[];
  for (const path of paths) {
    if (!(path.visible && box.intersects(path.bounds))) {
      continue;
    }
    for (const segment of path.segments) {
      if (box.contains(segment.point)) {
        segment.selected = true;
      }
    }
  }
};

const dragGrab = (grab: Grab, event: paper.ToolEvent, delta: paper.Point) => {
  if (grab.kind === "point") {
    // Every selected point moves together, across paths, as a box-selection
    // of several points is dragged as one.
    for (const segment of selectedSegments(grab.segment.path.project)) {
      segment.point = segment.point.add(delta);
    }
  } else if (grab.kind === "path") {
    for (const path of selectedPaths(grab.path.project)) {
      path.position = path.position.add(delta);
    }
  } else {
    dragHandle(grab.segment, grab.kind, event);
  }
};

function selectTool(engine: SvgEditorEngine) {
  const { scope } = engine;
  const tool = new scope.Tool();
  let mode: "move" | "scale" | "rotate" | "marquee" | null = null;
  let turn: ((event: paper.ToolEvent) => void) | null = null;
  let guided: ReturnType<typeof startGuidedMove> | null = null;
  let offset = new paper.Point(0, 0);
  let changed = false;
  let marquee: paper.Path | null = null;
  let scaleFrom: paper.Point | null = null;
  let scaleStart: paper.Rectangle | null = null;

  const steps = createDragSteps();
  tool.onMouseDown = (event: paper.ToolEvent) => {
    steps.reset();
    changed = false;
    const selected = engine.selectedTop;
    // A corner of the selection's box scales it.
    for (const item of selected) {
      const hit = item.hitTest(
        event.point,
        hitOptions(scope, { bounds: true, fill: false, stroke: false })
      );
      if (hit?.type === "bounds" && OPPOSITE[hit.name]) {
        mode = "scale";
        scaleStart = item.bounds.clone();
        scaleFrom = item.bounds[
          OPPOSITE[hit.name] as keyof paper.Rectangle
        ] as paper.Point;
        engine.checkpoint();
        return;
      }
    }
    if (rotateZoneAt(engine, event.point)) {
      mode = "rotate";
      engine.checkpoint();
      turn = startRotation(engine, event.point);
      return;
    }
    const hit = scope.project.hitTest(event.point, hitOptions(scope));
    const item = hit ? engine.pickable(hit.item) : null;
    if (item) {
      if (event.modifiers.shift) {
        item.selected = !item.selected;
      } else if (!item.selected) {
        engine.select(item);
      }
      mode = "move";
      engine.notify();
      return;
    }
    if (!event.modifiers.shift) {
      scope.project.deselectAll();
    }
    mode = "marquee";
    engine.notify();
  };

  tool.onMouseDrag = (event: paper.ToolEvent) => {
    if (mode === "move") {
      if (!changed) {
        engine.checkpoint();
        changed = true;
        guided = startGuidedMove(engine);
        offset = new paper.Point(0, 0);
      }
      offset = offset.add(steps.step(event));
      guided?.move(offset, event.modifiers.command);
    } else if (mode === "scale" && scaleFrom && scaleStart) {
      scaleSelection(engine, event, scaleFrom, scaleStart);
    } else if (mode === "rotate") {
      turn?.(event);
    } else if (mode === "marquee") {
      marquee?.remove();
      marquee = drawMarquee(scope, event);
    }
  };

  tool.onMouseUp = () => {
    if (mode === "marquee" && marquee) {
      const box = marquee.bounds;
      marquee.remove();
      marquee = null;
      for (const child of engine.root.children) {
        if (box.intersects(child.bounds)) {
          child.selected = true;
        }
      }
    }
    mode = null;
    turn = null;
    guided?.end();
    guided = null;
    engine.notify();
  };

  tool.onMouseMove = (event: paper.ToolEvent) => {
    showAddCue(engine, null);
    showRotateCue(engine, rotateZoneAt(engine, event.point));
  };
  return tool;
}

function directTool(engine: SvgEditorEngine) {
  const { scope } = engine;
  const tool = new scope.Tool();
  let grab: Grab | null = null;
  let changed = false;
  // A drag from empty space: the box whose points get selected.
  let marquee: paper.Path | null = null;
  let boxing = false;

  const steps = createDragSteps();
  tool.onMouseDown = (event: paper.ToolEvent) => {
    steps.reset();
    changed = false;
    grab = null;
    boxing = false;
    const spot = insertSpotAt(engine, event.point, event.modifiers.alt);
    if (spot) {
      const segment = addPointAt(engine, spot);
      grab = segment ? { kind: "point", segment } : null;
      // Adding the point was the undo step; a drag that follows joins it.
      changed = true;
      return;
    }
    const hit = scope.project.hitTest(
      event.point,
      hitOptions(scope, { handles: true, segments: true })
    );
    if (!hit) {
      if (!event.modifiers.shift) {
        scope.project.deselectAll();
      }
      boxing = true;
      engine.notify();
      return;
    }
    const path = engine.pickable(hit.item, true) as
      | paper.Path
      | paper.CompoundPath
      | null;
    if (!path) {
      return;
    }
    if (!(path.selected || event.modifiers.shift)) {
      scope.project.deselectAll();
    }
    path.selected = true;
    grab = grabFor(engine, hit, path, event);
    engine.notify();
  };

  tool.onMouseDrag = (event: paper.ToolEvent) => {
    if (boxing) {
      marquee?.remove();
      marquee = drawMarquee(scope, event);
      return;
    }
    if (!grab) {
      return;
    }
    if (!changed) {
      engine.checkpoint();
      changed = true;
    }
    dragGrab(grab, event, steps.step(event));
  };

  tool.onMouseMove = (event: paper.ToolEvent) =>
    showAddCue(engine, insertSpotAt(engine, event.point, event.modifiers.alt));

  tool.onMouseUp = () => {
    if (marquee) {
      const box = marquee.bounds;
      marquee.remove();
      marquee = null;
      selectPointsIn(engine.root, box);
    }
    boxing = false;
    grab = null;
    engine.notify();
  };

  tool.onKeyDown = (event: paper.KeyEvent) => {
    if (event.key !== "delete" && event.key !== "backspace") {
      return;
    }
    const segments = (scope.project.selectedItems as paper.Item[])
      .flatMap((item) => (item instanceof paper.Path ? item.segments : []))
      .filter((segment) => segment.selected);
    if (segments.length === 0) {
      return;
    }
    engine.checkpoint();
    for (const segment of segments) {
      segment.remove();
    }
    engine.notify();
  };
  return tool;
}

function penTool(engine: SvgEditorEngine, style: () => ToolStyle) {
  const { scope } = engine;
  const tool = new scope.Tool();
  let path: paper.Path | null = null;
  let current: paper.Segment | null = null;

  const finish = () => {
    if (path && path.segments.length < 2) {
      path.remove();
    }
    path = null;
    current = null;
    engine.notify();
  };

  tool.onMouseDown = (event: paper.ToolEvent) => {
    if (path) {
      const first = path.firstSegment;
      const closeEnough =
        path.segments.length > 2 &&
        first.point.getDistance(event.point) < 8 / scope.view.zoom;
      if (closeEnough) {
        path.closed = true;
        current = first;
        return;
      }
      path.add(event.point);
      current = path.lastSegment;
      return;
    }
    const spot = insertSpotAt(engine, event.point);
    if (spot) {
      addPointAt(engine, spot);
      return;
    }
    engine.checkpoint();
    scope.project.deselectAll();
    path = new paper.Path();
    applyStyle(path, style());
    if (!(path.fillColor || path.strokeColor)) {
      path.strokeColor = new paper.Color("#111111");
      path.strokeWidth = 1;
    }
    engine.root.addChild(path);
    path.add(event.point);
    path.selected = true;
    current = path.lastSegment;
  };

  // Dragging pulls a curve's handles out of the point, mirrored either side.
  tool.onMouseDrag = (event: paper.ToolEvent) => {
    if (!current) {
      return;
    }
    const out = event.point.subtract(current.point);
    current.handleOut = out;
    current.handleIn = out.multiply(-1);
  };

  tool.onMouseMove = (event: paper.ToolEvent) =>
    showAddCue(engine, path ? null : insertSpotAt(engine, event.point));

  tool.onMouseUp = () => {
    if (path?.closed) {
      finish();
    }
  };

  tool.onKeyDown = (event: paper.KeyEvent) => {
    if (event.key === "enter" || event.key === "escape") {
      finish();
    }
  };

  // Switching away leaves the path as drawn (see SvgEditor's tool change).
  (tool as paper.Tool & { finish?: () => void }).finish = finish;
  return tool;
}

function shapeTool(
  engine: SvgEditorEngine,
  kind: "rect" | "ellipse",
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
    let to = event.point;
    if (event.modifiers.shift) {
      const d = event.point.subtract(event.downPoint);
      const side = Math.max(Math.abs(d.x), Math.abs(d.y));
      to = event.downPoint.add(
        new paper.Point(
          (Math.sign(d.x) || 1) * side,
          (Math.sign(d.y) || 1) * side
        )
      );
    }
    const box = new paper.Rectangle(event.downPoint, to);
    shape =
      kind === "rect"
        ? new paper.Path.Rectangle(box)
        : new paper.Path.Ellipse(box);
    applyStyle(shape, style());
    if (!(shape.fillColor || shape.strokeColor)) {
      shape.fillColor = new paper.Color("#111111");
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

/** The text under a point, if any. */
export const textAt = (
  engine: SvgEditorEngine,
  point: paper.Point
): paper.PointText | null => {
  const { scope } = engine;
  const hit = scope.project.hitTest(point, {
    fill: true,
    stroke: true,
    tolerance: 4 / scope.view.zoom,
  });
  return hit?.item instanceof paper.PointText ? hit.item : null;
};

/**
 * Text: a click on text edits it, a click anywhere else places new text
 * there and edits that. The typing happens in a field over the canvas
 * (SvgEditor's TextField); this tool only says where.
 */
function textTool(
  engine: SvgEditorEngine,
  style: () => ToolStyle,
  edit: (text: paper.PointText, isNew: boolean) => void
) {
  const { scope } = engine;
  const tool = new scope.Tool();
  // Text pressed on: a drag moves it, a click without a drag edits it.
  let pressed: paper.PointText | null = null;
  let moved = false;
  const steps = createDragSteps();
  tool.onMouseDown = (event: paper.ToolEvent) => {
    steps.reset();
    const existing = textAt(engine, event.point);
    moved = false;
    pressed = existing;
    if (existing) {
      engine.select(existing);
      return;
    }
    engine.checkpoint();
    scope.project.deselectAll();
    const { fill } = style();
    const text = new paper.PointText({
      content: "",
      fillColor: new paper.Color(fill ?? "#111111"),
      fontFamily: "Georgia, serif",
      // A size that reads on the artboard whatever its units.
      fontSize: Math.max(12, Math.round(engine.frame.height / 8)),
      point: event.point,
    });
    engine.root.addChild(text);
    text.selected = true;
    edit(text, true);
  };
  tool.onMouseDrag = (event: paper.ToolEvent) => {
    if (!pressed) {
      return;
    }
    if (!moved) {
      engine.checkpoint();
      moved = true;
    }
    pressed.position = pressed.position.add(steps.step(event));
  };
  tool.onMouseUp = () => {
    if (pressed && !moved) {
      edit(pressed, false);
    }
    pressed = null;
    engine.notify();
  };
  return tool;
}

/** All the tools for one engine, by name. */
export const createTools = (
  engine: SvgEditorEngine,
  style: () => ToolStyle,
  editText: (text: paper.PointText, isNew: boolean) => void
): Record<ToolName, paper.Tool> => {
  const tools = {
    direct: directTool(engine),
    ellipse: shapeTool(engine, "ellipse", style),
    pen: penTool(engine, style),
    rect: shapeTool(engine, "rect", style),
    select: selectTool(engine),
    text: textTool(engine, style, editText),
  };
  hideAddCueOnOtherTools(engine, Object.values(tools));
  return tools;
};
