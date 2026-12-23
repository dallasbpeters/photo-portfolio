import { svgToPngBlob } from "./render";
import type { ImageTool } from "./types";

/**
 * A made picture as the file it goes onto the board as.
 *
 * The rule: art is SVG and photos are photos. An SVG is saved only when it
 * is shapes and text through and through. One that carries a picture inside
 * (a shader's pixels, a photo under a blend or a mask) is a picture wearing
 * an SVG's clothes: packed in as text it is a third larger than the image,
 * and the board's image optimizer passes SVGs by, so it is never resized or
 * re-encoded. A 1200×630 composite came out at 1.6 MB that way. Saved as
 * WebP it goes through the optimizer like any photo.
 */

/** A raster packed into the file: `href="data:image/png;base64,…"`. */
const PACKED_RASTER = /<image\b[^>]*\bhref\s*=\s*["']\s*data:image\/(?!svg)/i;

/** True when the SVG carries a raster picture inside it. */
export const hasPackedRaster = (svg: string): boolean =>
  PACKED_RASTER.test(svg);

/** Quality for WebP: photo-grade, a tenth of the PNG's size or less. */
const WEBP_QUALITY = 0.9;

/**
 * The SVG drawn to a WebP. A browser that can't write WebP hands back a PNG
 * instead (canvas.toBlob falls back by spec); the name follows what came out.
 */
export const svgToRasterFile = async (
  svg: string,
  size: { h: number; w: number },
  fileName: string
): Promise<File> => {
  const blob = await svgToPngBlob(svg, size.w, size.h, {
    quality: WEBP_QUALITY,
    type: "image/webp",
  });
  const webp = blob.type === "image/webp";
  return new File([blob], `${fileName}.${webp ? "webp" : "png"}`, {
    type: webp ? "image/webp" : "image/png",
  });
};

/** SVG for a vector tool's pure art; WebP for everything else. */
export const fileForMade = async (
  tool: Pick<ImageTool, "vector">,
  svg: string,
  size: { h: number; w: number },
  fileName: string
): Promise<File> =>
  tool.vector && !hasPackedRaster(svg)
    ? new File([svg], `${fileName}.svg`, { type: "image/svg+xml" })
    : await svgToRasterFile(svg, size, fileName);
