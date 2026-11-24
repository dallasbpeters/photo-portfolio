import paper from "paper";
import type { SvgEditorEngine } from "./engine";

/**
 * Corner radius, line ends and line joins for the selected shapes.
 *
 * A shape can take a corner radius when it has only sharp corners (a box, a
 * triangle, a star), or when this file rounded it before. A rounded corner is
 * two points, each with one handle pointing at the sharp corner it replaced,
 * so the sharp corner can always be found again from the shape itself: after a
 * move, a scale or a turn, and after undo, which reloads the file. The mark
 * that says "rounded here" is `data.rounded`, which paper.js keeps through
 * transforms and writes into the file.
 */

export type StrokeCap = "butt" | "round" | "square";
export type StrokeJoin = "miter" | "round" | "bevel";

export interface ShapeStyle {
  /** null when no selected shape can be rounded. */
  cornerRadius: number | null;
  strokeCap: StrokeCap;
  strokeJoin: StrokeJoin;
}

/** Handle length for a quarter circle, as a share of its radius. */
const KAPPA = 0.552_284_749_8;
const NEAR = 1e-6;

/** The sharp corners of `path`, or null when it is not a shape to round. */
export const cornersOf = (path: paper.Path): paper.Point[] | null => {
  if (!path.closed || path.segments.length < 3) {
    return null;
  }
  const { segments } = path;
  if (segments.every((s) => s.handleIn.isZero() && s.handleOut.isZero())) {
    return segments.map((s) => s.point.clone());
  }
  if (!path.data?.rounded || segments.length % 2 !== 0) {
    return null;
  }
  const corners: paper.Point[] = [];
  for (let i = 0; i < segments.length; i += 2) {
    const first = segments[i];
    const second = segments[i + 1];
    if (!(first && second && first.handleIn.isZero())) {
      return null;
    }
    corners.push(first.point.add(first.handleOut.divide(KAPPA)));
  }
  return corners;
};

/** The radius `path` is drawn with now, or 0 for sharp corners. */
const radiusOf = (path: paper.Path): number => {
  if (!path.data?.rounded) {
    return 0;
  }
  const [first] = path.segments;
  return first ? first.handleOut.length / KAPPA : 0;
};

/** Redraws `path` through `corners` with each corner rounded by `radius`. */
const roundInto = (
  path: paper.Path,
  corners: paper.Point[],
  radius: number
) => {
  if (radius <= NEAR) {
    path.segments = corners.map((p) => new paper.Segment(p));
    path.data.rounded = undefined;
    return;
  }
  const count = corners.length;
  const segments: paper.Segment[] = [];
  corners.forEach((corner, i) => {
    const before = corners[(i - 1 + count) % count] ?? corner;
    const after = corners[(i + 1) % count] ?? corner;
    // Never more than half of either side, so neighbours never cross.
    const r = Math.min(
      radius,
      corner.getDistance(before) / 2,
      corner.getDistance(after) / 2
    );
    const start = corner.add(before.subtract(corner).normalize(r));
    const end = corner.add(after.subtract(corner).normalize(r));
    segments.push(
      new paper.Segment(
        start,
        undefined,
        corner.subtract(start).multiply(KAPPA)
      ),
      new paper.Segment(end, corner.subtract(end).multiply(KAPPA), undefined)
    );
  });
  path.segments = segments;
  path.data.rounded = true;
};

/** Every shape in the selection, groups opened up. */
const shapesIn = (engine: SvgEditorEngine): paper.Path[] =>
  engine.selectedTop.flatMap((item) =>
    item instanceof paper.Path
      ? [item]
      : (item.getItems({ class: paper.Path }) as paper.Path[])
  );

const strokedIn = (engine: SvgEditorEngine): paper.Item[] =>
  engine.selectedTop.flatMap((item) =>
    item instanceof paper.Path || item instanceof paper.CompoundPath
      ? [item]
      : (item.getItems({
          match: (i: paper.Item) =>
            i instanceof paper.Path || i instanceof paper.CompoundPath,
        }) as paper.Item[])
  );

/** What the panel shows for the selection, or null with nothing selected. */
export const shapeStyleOf = (engine: SvgEditorEngine): ShapeStyle | null => {
  const [first] = strokedIn(engine);
  if (!first) {
    return null;
  }
  const roundable = shapesIn(engine).find((p) => cornersOf(p));
  return {
    cornerRadius: roundable ? radiusOf(roundable) : null,
    strokeCap: (first.strokeCap as StrokeCap) || "butt",
    strokeJoin: (first.strokeJoin as StrokeJoin) || "miter",
  };
};

/** Sets corner radius, line ends or joins on every selected shape. */
export const setShapeStyle = (
  engine: SvgEditorEngine,
  patch: Partial<ShapeStyle>
) => {
  const stroked = strokedIn(engine);
  if (stroked.length === 0) {
    return;
  }
  engine.checkpoint();
  if (typeof patch.cornerRadius === "number") {
    const radius = Math.max(0, patch.cornerRadius);
    for (const path of shapesIn(engine)) {
      const corners = cornersOf(path);
      if (corners) {
        roundInto(path, corners, radius);
      }
    }
  }
  for (const item of stroked) {
    if (patch.strokeCap) {
      item.strokeCap = patch.strokeCap;
    }
    if (patch.strokeJoin) {
      item.strokeJoin = patch.strokeJoin;
    }
  }
  engine.notify();
};
