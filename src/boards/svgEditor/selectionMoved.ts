import type { SvgEditorEngine } from "./engine";

/**
 * The selection moved, scaled or turned mid-drag: a lighter signal than the
 * engine's notify (no panel redraws), for what follows the selection live,
 * as its box (SelectionFrame).
 */

const listeners = new WeakMap<SvgEditorEngine, Set<() => void>>();

export const onSelectionMoved = (
  engine: SvgEditorEngine,
  listener: () => void
): (() => void) => {
  const set = listeners.get(engine) ?? new Set();
  listeners.set(engine, set);
  set.add(listener);
  return () => set.delete(listener);
};

export const selectionMoved = (engine: SvgEditorEngine) => {
  for (const listener of listeners.get(engine) ?? []) {
    listener();
  }
};
