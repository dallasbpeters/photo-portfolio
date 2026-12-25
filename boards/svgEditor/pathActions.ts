import paper from "paper";
import type { SvgEditorEngine } from "./engine";
import { selectedSegments } from "./tools";

/**
 * What the right-click menu does to paths and their points. Each is one
 * undoable step, and says whether it did anything, so the menu offers only
 * what applies.
 */

/** The selected paths, at any depth: a compound path's pieces included. */
const pathsIn = (engine: SvgEditorEngine): paper.Path[] =>
  engine.selection.flatMap((item) => {
    if (item instanceof paper.Path) {
      return [item];
    }
    return item.getItems({ class: paper.Path }) as paper.Path[];
  });

export const hasPaths = (engine: SvgEditorEngine) => pathsIn(engine).length > 0;

/** Acts on `items` as one undoable step; false, and no step, with none. */
const run = <T>(
  engine: SvgEditorEngine,
  items: T[],
  act: (items: T[]) => void
): boolean => {
  if (items.length === 0) {
    return false;
  }
  engine.checkpoint();
  act(items);
  engine.notify();
  return true;
};

/** The selected points turned smooth (curved through) or corner (sharp). */
export const setPointsSmooth = (engine: SvgEditorEngine, smooth: boolean) =>
  run(engine, selectedSegments(engine.scope.project), (segments) => {
    for (const segment of segments) {
      if (smooth) {
        segment.smooth({ type: "catmull-rom" });
      } else {
        segment.handleIn = new paper.Point(0, 0);
        segment.handleOut = new paper.Point(0, 0);
      }
    }
  });

/** Each selected path's points in the opposite order. */
export const reversePaths = (engine: SvgEditorEngine) =>
  run(engine, pathsIn(engine), (paths) => {
    for (const path of paths) {
      path.reverse();
    }
  });

/** Fewer points on the same curve, for a traced or hand-drawn path. */
export const simplifyPaths = (engine: SvgEditorEngine) =>
  run(
    engine,
    pathsIn(engine).filter((p) => p.segments.length > 2),
    (paths) => {
      for (const path of paths) {
        path.simplify(2.5 / engine.scope.view.zoom);
      }
    }
  );

const topPaths = (engine: SvgEditorEngine) =>
  engine.selectedTop.filter(
    (item): item is paper.Path => item instanceof paper.Path
  );

/**
 * Two or more paths as one compound path: where they overlap, the shape is
 * cut out (a letter's counter, a ring). Painted as the bottom one was.
 */
export const makeCompound = (engine: SvgEditorEngine) => {
  const paths = topPaths(engine);
  return run(engine, paths.length >= 2 ? paths : [], ([bottom, ...rest]) => {
    if (!bottom) {
      return;
    }
    const compound = new paper.CompoundPath({});
    compound.copyAttributes(bottom, false);
    bottom.parent.insertChild(bottom.index, compound);
    compound.addChildren([bottom, ...rest]);
    compound.fillRule = "evenodd";
    engine.clearSelection();
    compound.selected = true;
  });
};

/** A compound path back into its separate paths, each painted as it was. */
export const releaseCompound = (engine: SvgEditorEngine) =>
  run(
    engine,
    engine.selectedTop.filter(
      (item): item is paper.CompoundPath => item instanceof paper.CompoundPath
    ),
    (compounds) => {
      for (const compound of compounds) {
        const parts = [...compound.children] as paper.Path[];
        for (const part of parts) {
          part.copyAttributes(compound, false);
        }
        compound.parent.insertChildren(compound.index, parts);
        compound.remove();
      }
    }
  );

/** A stroke's outline as a filled shape, for one path. */
const outlineOf = (path: paper.Path): paper.PathItem => {
  const half = path.strokeWidth / 2;
  const flat = path.clone({ insert: false }) as paper.Path;
  flat.flatten(0.5);
  const left: paper.Point[] = [];
  const right: paper.Point[] = [];
  for (const segment of flat.segments) {
    const normal = flat
      .getNormalAt(flat.getOffsetOf(segment.point))
      ?.multiply(half);
    if (normal) {
      left.push(segment.point.add(normal));
      right.push(segment.point.subtract(normal));
    }
  }
  if (path.closed) {
    return new paper.CompoundPath({
      children: [
        new paper.Path({ closed: true, segments: left }),
        new paper.Path({ closed: true, segments: right }),
      ],
      fillRule: "evenodd",
    });
  }
  return new paper.Path({
    closed: true,
    segments: [...left, ...right.reverse()],
  });
};

/**
 * A stroke as a filled shape of its own outline, so it scales and cuts
 * like any shape. The ends come out flat.
 */
export const outlineStroke = (engine: SvgEditorEngine) =>
  run(
    engine,
    topPaths(engine).filter(
      (path) => Boolean(path.strokeColor) && path.strokeWidth > 0
    ),
    (paths) => {
      for (const path of paths) {
        const shape = outlineOf(path);
        shape.fillColor = path.strokeColor;
        shape.opacity = path.opacity;
        path.parent.insertChild(path.index, shape);
        path.remove();
        shape.selected = true;
      }
    }
  );

/** The selected points removed; a path left with fewer than two goes. */
export const deletePoints = (engine: SvgEditorEngine) =>
  run(engine, selectedSegments(engine.scope.project), (segments) => {
    for (const segment of segments) {
      const { path } = segment;
      segment.remove();
      if (path.segments.length < 2) {
        path.remove();
      }
    }
  });
