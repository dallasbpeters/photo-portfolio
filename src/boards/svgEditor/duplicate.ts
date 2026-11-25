import paper from "paper";
import type { SvgEditorEngine } from "./engine";

/**
 * Duplicate (⌘D): a copy of each selected shape, just above it and nudged
 * down and right so it can be seen to be there, with the copies selected so
 * the next drag moves them and not the originals.
 *
 * The nudge is a fixed distance on screen, not in the file, so a copy is a
 * small step away at any zoom.
 */

/** How far a copy lands from its original, in screen pixels. */
export const NUDGE_PX = 10;

export const duplicateSelection = (engine: SvgEditorEngine): paper.Item[] => {
  const items = engine.selectedTop;
  if (items.length === 0) {
    return [];
  }
  engine.checkpoint();
  const step = NUDGE_PX / (engine.scope.view.zoom || 1);
  const copies = items.map((item) => {
    // A clone keeps the item's style, data (its effects) and name.
    const copy = item.clone({ insert: false });
    copy.insertAbove(item);
    copy.translate(new paper.Point(step, step));
    return copy;
  });
  engine.scope.project.deselectAll();
  for (const copy of copies) {
    copy.selected = true;
  }
  engine.notify();
  return copies;
};
