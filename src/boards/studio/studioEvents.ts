/**
 * Opening the Studio from anywhere (the insert palette, the design canvas)
 * without threading the board's internals through to each.
 */

const EVENT = "board-studio";

export const openStudio = (toolId: string): void => {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { toolId } }));
};

export const onOpenStudio = (
  handler: (toolId: string) => void
): (() => void) => {
  const listener = (e: Event) =>
    handler(
      String((e as CustomEvent<{ toolId?: string }>).detail?.toolId ?? "")
    );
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
