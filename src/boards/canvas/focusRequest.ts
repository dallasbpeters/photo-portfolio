import type { Bounds } from "../geometry/viewportModel";

/**
 * Asks the canvas to bring a region into view, from outside it.
 *
 * The Frames panel lists the board's frames and a row press should take you to
 * one, but the viewport lives inside BoardCanvas, which has no room to carry
 * another callback. An event, like the history's (historyRequest.ts), reaches
 * it without threading anything through.
 */

const EVENT = "board-focus";

/** The breathing room around a focused region, as a share of its size. */
const MARGIN = 0.08;

export const requestFocus = (bounds: Bounds): void => {
  const padX = bounds.width * MARGIN;
  const padY = bounds.height * MARGIN;
  window.dispatchEvent(
    new CustomEvent<Bounds>(EVENT, {
      detail: {
        height: bounds.height + padY * 2,
        width: bounds.width + padX * 2,
        x: bounds.x - padX,
        y: bounds.y - padY,
      },
    })
  );
};

export const onFocusRequest = (
  handler: (bounds: Bounds) => void
): (() => void) => {
  const listener = (e: Event) => {
    const bounds = (e as CustomEvent<Bounds>).detail;
    if (bounds) {
      handler(bounds);
    }
  };
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};
