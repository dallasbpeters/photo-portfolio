import paper from "paper";
import type { SvgEditorEngine } from "./engine";

/**
 * Editing the points of a path that is already drawn.
 *
 * Adding a point to a path that is already drawn: a click on the outline of
 * the selected path puts a new point there, and the shape does not change
 * (the curve is split where it was clicked, its handles shortened to fit).
 * Both the Points tool and the Pen do it, as in Illustrator and Figma.
 *
 * While the pointer is over a place where a click would add one, a ghost
 * point sits there and the cursor says "add", so the click is not a guess.
 */

/** Where a click would add a point: a place on one curve of one path. */
export interface InsertSpot {
  location: paper.CurveLocation;
  path: paper.Path;
}

// paper.js will not split a curve this close to either end (Curve.divideAtTime).
const END_TIME = 1e-8;

/**
 * The place on a path's outline under `point`, if a click there would add a
 * point. Only the selected path takes one, unless `anyPath` (Alt held). A
 * point or a handle under the pointer wins: that press grabs it instead.
 */
export const insertSpotAt = (
  engine: SvgEditorEngine,
  point: paper.Point,
  anyPath = false
): InsertSpot | null => {
  const { scope } = engine;
  const hit = scope.project.hitTest(point, {
    curves: true,
    fill: false,
    handles: true,
    segments: true,
    stroke: true,
    tolerance: 4 / scope.view.zoom,
  });
  const onOutline = hit?.type === "curve" || hit?.type === "stroke";
  if (!(hit && onOutline && hit.location)) {
    return null;
  }
  const path = engine.pickable(hit.item, true);
  if (!(path instanceof paper.Path && (anyPath || path.selected))) {
    return null;
  }
  const { time } = hit.location;
  if (time <= END_TIME || time >= 1 - END_TIME) {
    return null;
  }
  return { location: hit.location, path };
};

/**
 * Splits the curve at `spot`, as one undo step, and leaves the new point as
 * the only one selected, so a drag that follows moves it. The cue goes: the
 * point it promised is now there.
 */
export const addPointAt = (
  engine: SvgEditorEngine,
  spot: InsertSpot
): paper.Segment | null => {
  const { curve, time } = spot.location;
  if (!curve) {
    return null;
  }
  engine.checkpoint();
  const after = curve.divideAtTime(time);
  if (!after) {
    return null;
  }
  for (const path of engine.scope.project.getItems({
    class: paper.Path,
  }) as paper.Path[]) {
    for (const segment of path.segments) {
      segment.selected = false;
    }
  }
  spot.path.selected = true;
  after.segment1.selected = true;
  showAddCue(engine, null);
  engine.notify();
  return after.segment1;
};

/**
 * The paths selected with the Points tool, which a drag on one of them moves
 * together. A compound path's own pieces go with it, not twice.
 */
export const selectedPaths = (
  project: paper.Project
): (paper.Path | paper.CompoundPath)[] =>
  (project.selectedItems as paper.Item[]).filter(
    (item): item is paper.Path | paper.CompoundPath =>
      (item instanceof paper.Path || item instanceof paper.CompoundPath) &&
      !(item.parent instanceof paper.CompoundPath && item.parent.selected)
  );

/**
 * A point or handle of a selected path under `point`, even when another
 * shape lies on top of it. Its points and handles are drawn over the
 * whole drawing, so a press on one must take it, not the shape above.
 */
export const selectedPartAt = (
  engine: SvgEditorEngine,
  point: paper.Point
): paper.HitResult | null => {
  const tolerance = 6 / engine.scope.view.zoom;
  for (const item of selectedPaths(engine.scope.project)) {
    const hit = item.hitTest(point, {
      fill: false,
      handles: true,
      segments: true,
      stroke: false,
      tolerance,
    });
    if (hit && hit.type !== "fill" && hit.type !== "stroke") {
      return hit;
    }
  }
  return null;
};

// ---- The cue -----------------------------------------------------------

const cues = new WeakMap<HTMLCanvasElement, HTMLSpanElement>();

/** The ghost point over this engine's canvas, made the first time it is needed. */
const cueOf = (canvas: HTMLCanvasElement): HTMLSpanElement | null => {
  const existing = cues.get(canvas);
  if (existing) {
    return existing;
  }
  const stage = canvas.parentElement;
  if (!stage) {
    return null;
  }
  const cue = document.createElement("span");
  cue.className = "svg-editor__add-cue";
  cue.setAttribute("aria-hidden", "true");
  cue.hidden = true;
  stage.append(cue);
  cues.set(canvas, cue);
  canvas.addEventListener("pointerleave", () => {
    cue.hidden = true;
    delete canvas.dataset.adding;
  });
  return cue;
};

/** Shows the ghost point at `spot`, or hides it when there is none. */
export const showAddCue = (
  engine: SvgEditorEngine,
  spot: InsertSpot | null
) => {
  const canvas = engine.scope.view.element;
  if (!canvas) {
    return;
  }
  if (!spot) {
    const cue = cues.get(canvas);
    if (cue) {
      cue.hidden = true;
    }
    delete canvas.dataset.adding;
    return;
  }
  const cue = cueOf(canvas);
  if (!cue) {
    return;
  }
  const at = engine.scope.view.projectToView(spot.location.point);
  cue.style.translate = `${at.x}px ${at.y}px`;
  cue.hidden = false;
  canvas.dataset.adding = "true";
};

/** Any tool that does not add points clears the cue the ones that do left. */
export const hideAddCueOnOtherTools = (
  engine: SvgEditorEngine,
  tools: paper.Tool[]
) => {
  for (const tool of tools) {
    tool.onMouseMove ??= () => showAddCue(engine, null);
  }
};

// ---- Smooth and corner ---------------------------------------------------

/** Smooth ↔ corner, for the point double-clicked with the point tool. */
export const togglePointAt = (
  engine: SvgEditorEngine,
  point: paper.Point
): boolean => {
  const { scope } = engine;
  const hit =
    selectedPartAt(engine, point) ??
    scope.project.hitTest(point, {
      segments: true,
      tolerance: 4 / scope.view.zoom,
    });
  if (hit?.type !== "segment") {
    return false;
  }
  engine.checkpoint();
  const { segment } = hit;
  if (segment.handleIn.isZero() && segment.handleOut.isZero()) {
    segment.smooth({ type: "catmull-rom" });
  } else {
    segment.handleIn = new paper.Point(0, 0);
    segment.handleOut = new paper.Point(0, 0);
  }
  engine.notify();
  return true;
};
