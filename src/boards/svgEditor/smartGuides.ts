import paper from "paper";
import type { Guides } from "../geometry/alignmentGuides";
import { snapMove } from "../geometry/alignmentGuides";
import { buildSnapIndex } from "../geometry/snapIndex";
import type { SvgEditorEngine } from "./engine";

/**
 * Smart guides while the Select tool moves shapes: the selection's edges and
 * centre snap to the other shapes' and the artboard's, and a line shows what
 * it lined up with. The board's own guide maths (geometry/alignmentGuides.ts)
 * does the matching, so both snap the same way. Hold ⌘ or Ctrl to move
 * without snapping.
 */

/** The board's guide colour, so a guide looks the same in both places. */
const guideColor = (engine: SvgEditorEngine): paper.Color => {
  const canvas = engine.scope.view.element;
  const value = canvas
    ? getComputedStyle(canvas).getPropertyValue("--color-selection-bright")
    : "";
  return new paper.Color(value.trim() || "#ff2d7a");
};

const unionOf = (items: paper.Item[]): paper.Rectangle | null => {
  const [first, ...rest] = items;
  if (!first) {
    return null;
  }
  let box = first.bounds;
  for (const item of rest) {
    box = box.unite(item.bounds);
  }
  return box;
};

const boxOf = (r: paper.Rectangle) => ({
  height: r.height,
  width: r.width,
  x: r.x,
  y: r.y,
});

/** The guide lines, as paper paths one screen pixel wide. */
const drawGuides = (
  engine: SvgEditorEngine,
  guides: Guides,
  color: paper.Color
): paper.Path[] => {
  const unit = 1 / engine.scope.view.zoom;
  const line = (from: paper.Point, to: paper.Point) => {
    const path = new paper.Path.Line(from, to);
    path.strokeColor = color;
    path.strokeWidth = unit;
    // paper.js draws a guide above everything and never hit-tests it.
    Object.assign(path, { guide: true });
    return path;
  };
  return [
    ...guides.vertical.map((g) =>
      line(
        new paper.Point(g.position, g.from),
        new paper.Point(g.position, g.to)
      )
    ),
    ...guides.horizontal.map((g) =>
      line(
        new paper.Point(g.from, g.position),
        new paper.Point(g.to, g.position)
      )
    ),
  ];
};

/**
 * Starts a guided move of the selection. The function it returns moves the
 * selection to `offset` from where it started, nudged onto any guide in
 * reach; `end` takes the guide lines away.
 */
export const startGuidedMove = (engine: SvgEditorEngine) => {
  const moving = engine.selectedTop;
  const start = unionOf(moving);
  const skip = new Set(moving);
  const others = engine.root.children
    .filter((item) => item.visible && !skip.has(item))
    .map((item, i) => ({
      ...boxOf(item.bounds),
      id: `${i}`,
      kind: "drawing" as const,
    }));
  const index = buildSnapIndex(
    [
      ...others,
      { ...boxOf(engine.frame), id: "artboard", kind: "frame" as const },
    ],
    { includeCanvas: false }
  );
  const color = guideColor(engine);
  let applied = new paper.Point(0, 0);
  let lines: paper.Path[] = [];

  const clear = () => {
    for (const path of lines) {
      path.remove();
    }
    lines = [];
  };

  const move = (offset: paper.Point, free = false) => {
    clear();
    let total = offset;
    if (start && !free) {
      const want = new paper.Rectangle(start.point.add(offset), start.size);
      const snapped = snapMove(boxOf(want), index, {
        scale: engine.scope.view.zoom,
      });
      total = offset.add(
        new paper.Point(snapped.x - want.x, snapped.y - want.y)
      );
      lines = drawGuides(engine, snapped.guides, color);
    }
    const step = total.subtract(applied);
    for (const item of moving) {
      item.position = item.position.add(step);
    }
    applied = total;
  };

  return { end: clear, move };
};
