import { duplicateSelection } from "./duplicate";
import type { SvgEditorEngine } from "./engine";
import { joinPoints } from "./splitJoin";

/** The ⌘/Ctrl shortcut for a key, if it has one. */
export const shortcutFor = (
  engine: SvgEditorEngine,
  key: string,
  shift: boolean,
  onSave: () => void
): (() => void) | undefined => {
  switch (key) {
    case "z":
      return shift ? () => engine.redo() : () => engine.undo();
    case "g":
      return shift ? () => engine.ungroup() : () => engine.group();
    case "a":
      return () => engine.selectAll();
    case "d":
      return () => {
        duplicateSelection(engine);
      };
    case "s":
      return onSave;
    case "j":
      // Join the two selected end points, as Illustrator's ⌘J.
      return () => {
        joinPoints(engine);
      };
    default:
      return;
  }
};
