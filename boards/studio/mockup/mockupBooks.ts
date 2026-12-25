import { loadImage } from "../../canvas/halftoneGl";
import { MOCKUP_TEMPLATES, renderTemplate } from "../../canvas/mockupTemplate";
import { edgeColorOf } from "../../canvas/renderMockupNode";

/**
 * The baked book templates (public/mockups, mockupTemplate.ts) as choices in
 * the Mockup Studio. These are photographs with the cover mapped on, not 3D:
 * the angle and light are the photograph's, so they take no turn or shadow
 * settings, only the picture.
 */

export const BOOK_TEMPLATES = MOCKUP_TEMPLATES.map(({ id, label }) => ({
  id,
  label,
}));

export const isBookTemplate = (id: string | null | undefined): boolean =>
  BOOK_TEMPLATES.some((t) => t.id === id);

/** Narrow enough to redraw as the picture changes, wide enough to judge. */
export const BOOK_PREVIEW_WIDTH = 900;

/**
 * The picture as a book, drawn on the template `id`. The spine takes the
 * color along the cover's left edge, as the Mockup node does by default.
 * At the template's own resolution unless `width` is smaller.
 */
export const renderBook = async (
  id: string,
  picture: string,
  width?: number
): Promise<HTMLCanvasElement> => {
  const template = MOCKUP_TEMPLATES.find((t) => t.id === id);
  if (!template) {
    throw new Error("That book template is not available.");
  }
  const cover = await loadImage(picture);
  return await renderTemplate(template.base, cover, {
    outputWidth: width,
    spine: edgeColorOf(cover),
  });
};

export const canvasPng = async (canvas: HTMLCanvasElement): Promise<Blob> => {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!blob) {
    throw new Error("The mockup could not be saved as a picture.");
  }
  return blob;
};
