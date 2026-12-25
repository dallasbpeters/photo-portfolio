/**
 * Opening the Studio from anywhere (the insert palette, the design canvas)
 * without threading the board's internals through to each.
 */

const EVENT = "board-studio";

/**
 * Opens the Studio on a tool; with `itemId`, on that board item's picture
 * (the Mockup Studio, from a picture's or a frame's tool bar).
 */
export const openStudio = (toolId: string, itemId?: string): void => {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { itemId, toolId } }));
};

export const onOpenStudio = (
  handler: (toolId: string, itemId?: string) => void
): (() => void) => {
  const listener = (e: Event) => {
    const { detail } = e as CustomEvent<{ itemId?: string; toolId?: string }>;
    handler(String(detail?.toolId ?? ""), detail?.itemId || undefined);
  };
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};

const FRAME_EVENT = "board-studio-frame";

/** The Studio, opened on a frame a layout made, to change and rebuild it. */
export const openStudioOnFrame = (frameId: string): void => {
  window.dispatchEvent(new CustomEvent(FRAME_EVENT, { detail: { frameId } }));
};

export const onOpenStudioOnFrame = (
  handler: (frameId: string) => void
): (() => void) => {
  const listener = (e: Event) => {
    const id = (e as CustomEvent<{ frameId?: string }>).detail?.frameId;
    if (id) {
      handler(id);
    }
  };
  window.addEventListener(FRAME_EVENT, listener);
  return () => window.removeEventListener(FRAME_EVENT, listener);
};
