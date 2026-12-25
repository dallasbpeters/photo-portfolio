/**
 * Opening the SVG editor over an item, from the item's tool bar, without
 * threading a callback through the canvas: the bar asks, and the host
 * mounted beside the canvas (SvgEditorHost) answers. The same pattern as
 * saving an edit (io/svgEditEvents.ts).
 */

const EVENT = "board-svg-editor-open";

export interface SvgEditorRequest {
  /**
   * The item's element, measured so the editor opens exactly over it. Left
   * out (a new drawing, not yet drawn on the board), the drawing opens
   * fitted to the window.
   */
  anchor?: HTMLElement;
  itemId: string;
  url: string;
}

export const openSvgEditor = (request: SvgEditorRequest) => {
  window.dispatchEvent(
    new CustomEvent<SvgEditorRequest>(EVENT, { detail: request })
  );
};

export const onOpenSvgEditor = (
  handler: (request: SvgEditorRequest) => void
): (() => void) => {
  const listener = (e: Event) =>
    handler((e as CustomEvent<SvgEditorRequest>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};
