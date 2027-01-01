import sharp from "sharp";
import { persistBytes } from "./persistGenerated.js";
import { resolvePublicUrl } from "./publicHost.js";
import { shrinkForFal } from "./shrinkForFal.js";

/**
 * A picture as an image model will take it: not over fal's size limit, and a
 * PNG where it was an SVG (a logo, a pattern, a vector cover), since none of
 * them read one.
 */

const SVG_PATH = /\.svg$/i;
/** Enough for the model to see the shapes; it scales what it is sent anyway. */
const SVG_SIDE = 1536;
const MAX_SVG_BYTES = 8_000_000;

const isSvg = (url: string): boolean => SVG_PATH.test(new URL(url).pathname);

const drawnAsPng = async (url: string): Promise<string> => {
  if (!(await resolvePublicUrl(url)).ok) {
    throw new Error("That picture isn't public");
  }
  const res = await fetch(url);
  const svg = res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  if (!svg || svg.byteLength > MAX_SVG_BYTES) {
    throw new Error("That SVG couldn't be read");
  }
  const png = await sharp(svg)
    .resize({ fit: "inside", height: SVG_SIDE, width: SVG_SIDE })
    .png()
    .toBuffer();
  return await persistBytes(png, "boards/ai", "image/png");
};

export const pictureForModel = async (url: string): Promise<string> =>
  isSvg(url) ? await drawnAsPng(url) : await shrinkForFal(url);
