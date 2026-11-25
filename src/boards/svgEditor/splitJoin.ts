import paper from "paper";
import type { SvgEditorEngine } from "./engine";
import { selectedSegments } from "./tools";

/**
 * Cutting a path at its selected points, and joining two selected end
 * points, as Illustrator's scissors and Join do. Both work on the points
 * picked with the Points tool, and each is one undo step.
 */

const NEAR = 0.01;

const isEnd = (segment: paper.Segment) =>
  segment.path && !segment.path.closed
    ? segment.isFirst() || segment.isLast()
    : false;

/** The path holding a cuttable point at `at`: not an open path's end. */
const pathCuttableAt = (
  engine: SvgEditorEngine,
  at: paper.Point
): { path: paper.Path; segment: paper.Segment } | null => {
  for (const path of engine.scope.project.getItems({
    class: paper.Path,
  }) as paper.Path[]) {
    const segment = path.segments.find(
      (s) => s.point.getDistance(at) < NEAR && !isEnd(s)
    );
    if (segment) {
      return { path, segment };
    }
  }
  return null;
};

/**
 * Cuts each path at each of its selected points. A closed shape opens there;
 * an open path becomes two. Returns how many cuts were made.
 */
export const splitAtPoints = (engine: SvgEditorEngine): number => {
  // By place, not by segment: each cut copies the point it cuts at, so the
  // segments picked before the first cut are not all still in their paths.
  const places = selectedSegments(engine.scope.project)
    .filter((s) => !isEnd(s))
    .map((s) => s.point.clone());
  if (places.length === 0) {
    return 0;
  }
  engine.checkpoint();
  let cuts = 0;
  for (const at of places) {
    const found = pathCuttableAt(engine, at);
    if (found) {
      const location = found.path.getLocationOf(found.segment.point);
      if (location && found.path.splitAt(location)) {
        cuts += 1;
      }
    }
  }
  engine.notify();
  return cuts;
};

/** True when two end points are selected, ready to join. */
export const canJoin = (engine: SvgEditorEngine): boolean => {
  const picked = selectedSegments(engine.scope.project);
  return picked.length === 2 && picked.every(isEnd);
};

/**
 * Joins the two selected end points. On one path, it closes; on two, they
 * become one path, the second's end meeting the first's with a straight
 * line, or merged into one point where the two ends already touch.
 */
export const joinPoints = (engine: SvgEditorEngine): boolean => {
  const picked = selectedSegments(engine.scope.project);
  const [a, b] = picked;
  if (!(a && b && canJoin(engine) && a.path && b.path)) {
    return false;
  }
  engine.checkpoint();
  if (a.path === b.path) {
    const { path } = a;
    const first = path.firstSegment;
    const last = path.lastSegment;
    if (first.point.getDistance(last.point) < NEAR) {
      first.handleIn = last.handleIn;
      last.remove();
    }
    path.closed = true;
    engine.notify();
    return true;
  }
  const one = a.path;
  const two = b.path;
  // The first path runs to the picked end; the second starts from its own.
  if (a.isFirst()) {
    one.reverse();
  }
  if (b.isLast()) {
    two.reverse();
  }
  one.join(two, NEAR);
  one.selected = true;
  engine.notify();
  return true;
};
