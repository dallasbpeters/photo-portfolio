/**
 * One layer hovered in two places: pointing at a row in the Layers panel
 * outlines that layer on the canvas, and pointing at a layer on the canvas
 * lights its row, as Framer links the two. Marked straight on the DOM so a
 * hover never re-renders the page.
 */
const HOVERED = "data-hovered";

export const hoverLayer = (
  from: Element,
  id: string | null,
  { canvas = true }: { canvas?: boolean } = {}
) => {
  const builder = from.closest(".page-builder");
  if (!builder) {
    return;
  }
  for (const marked of builder.querySelectorAll(`[${HOVERED}]`)) {
    marked.removeAttribute(HOVERED);
  }
  if (!id) {
    return;
  }
  const key = CSS.escape(id);
  builder
    .querySelector(`.page-builder__layer[data-layer-id="${key}"]`)
    ?.setAttribute(HOVERED, "");
  if (canvas) {
    builder
      .querySelector(
        `.page-builder__stage [data-page-layer="${key}"], .page-builder__stage [data-concept-id="${key}"]`
      )
      ?.setAttribute(HOVERED, "");
  }
};
