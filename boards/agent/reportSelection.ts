import type { Selection } from "../geometry/selectionModel";

/**
 * Copies the canvas's selected ids into the caller's ref, when there is one:
 * how the canvas agent knows what "these" means without the canvas re-rendering
 * anything for it.
 */
export const reportSelection = (
  ref: { current: string[] } | undefined,
  selection: Selection
): void => {
  if (ref) {
    ref.current = [...selection];
  }
};
