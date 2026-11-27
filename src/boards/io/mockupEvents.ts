/**
 * Asking the board to mock an item up as a real printed card, from a button
 * that has no reach into the board's internals (a frame's tool bar). The
 * board editor answers (useBoardVectorTools). The same pattern as opening the
 * SVG editor (svgEditorEvents.ts) and the Studio (studioEvents.ts).
 */

const EVENT = "board-mockup-request";

export const requestMockup = (itemId: string): void => {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { itemId } }));
};

export const onMockupRequest = (
  handler: (itemId: string) => void
): (() => void) => {
  const listener = (e: Event) => {
    const id = (e as CustomEvent<{ itemId?: string }>).detail?.itemId;
    if (id) {
      handler(id);
    }
  };
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};
