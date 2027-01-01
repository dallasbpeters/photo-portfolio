import sharp from "sharp";
import { persistBytes } from "./persistGenerated.js";
import { resolvePublicUrl } from "./publicHost.js";
import { shrinkForFal } from "./shrinkForFal.js";

/**
 * A picture as an image model will take it: not over fal's size limit, and a
 * PNG where it was something only some of them read: an SVG (a logo, a
 * pattern, a vector cover), an AVIF or a GIF. Recraft takes PNG, JPG and WebP.
 */

const REDRAW_PATH = /\.(?:avif|gif|svg)$/i;
/** Enough for the model to see the shapes; it scales what it is sent anyway. */
const PNG_SIDE = 1536;
const MAX_BYTES = 20_000_000;

const needsRedraw = (url: string): boolean =>
  REDRAW_PATH.test(new URL(url).pathname);

const drawnAsPng = async (url: string): Promise<string> => {
  if (!(await resolvePublicUrl(url)).ok) {
    throw new Error("That picture isn't public");
  }
  const res = await fetch(url);
  const file = res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  if (!file || file.byteLength > MAX_BYTES) {
    throw new Error("One of the pictures couldn't be read");
  }
  const png = await sharp(file)
    .resize({ fit: "inside", height: PNG_SIDE, width: PNG_SIDE })
    .png()
    .toBuffer();
  return await persistBytes(png, "boards/ai", "image/png");
};

export const pictureForModel = async (url: string): Promise<string> =>
  needsRedraw(url) ? await drawnAsPng(url) : await shrinkForFal(url);
