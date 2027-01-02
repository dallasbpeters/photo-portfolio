import sharp from "sharp";
import type { CoverSize } from "../../config/coverScene.js";
import { cutTo } from "../../config/coverShapes.js";

/**
 * A drawn picture as the size asked for: the middle of it, in the size's own
 * proportions. A print keeps every pixel it has. A picture for a screen is
 * brought down to twice its size, which is as sharp as any screen shows.
 */

/** Less than this off a side is a rounding, not another shape. */
const SAME = 2;
const SCREEN_DENSITY = 2;

export interface CutPicture {
  bytes: Buffer;
  h: number;
  w: number;
}

/** Null where it is already right, so the file is kept as it came. */
export const cutPicture = async (
  bytes: ArrayBuffer | Buffer,
  size: CoverSize
): Promise<CutPicture | null> => {
  const file = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  const { height = 0, width = 0 } = await sharp(file).metadata();
  if (!(height && width)) {
    return null;
  }
  const { h, w } = cutTo({ h: height, w: width }, size);
  const most = size.inches ? 1 : (size.w * SCREEN_DENSITY) / w;
  const whole = Math.abs(h - height) < SAME && Math.abs(w - width) < SAME;
  if (whole && most >= 1) {
    return null;
  }
  const cut = sharp(file).extract({
    height: h,
    left: Math.floor((width - w) / 2),
    top: Math.floor((height - h) / 2),
    width: w,
  });
  const at =
    most < 1
      ? { h: size.h * SCREEN_DENSITY, w: size.w * SCREEN_DENSITY }
      : { h, w };
  const sized =
    most < 1 ? cut.resize({ fit: "fill", height: at.h, width: at.w }) : cut;
  return { bytes: await sized.png().toBuffer(), ...at };
};
