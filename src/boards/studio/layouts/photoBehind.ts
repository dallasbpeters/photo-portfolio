import { photo } from "./layoutKit";
import type { Layout, LayoutKit } from "./layoutTool";
import { raw } from "./tape";

/**
 * A photo picked for a layout that has no place for one (a numbered list, a
 * quote card) fills the whole post behind the words, under a wash of the
 * ground's color so the words still read on it. Nothing without a photo.
 */

/** How much of the ground lies over the photo. */
const WASH = 0.72;

export const photoBehind = (
  k: LayoutKit,
  layout: Layout | undefined
): string => {
  if (!k.image || layout?.picture || layout?.usesPicture) {
    return "";
  }
  return (
    photo(k.image, { h: k.H, w: k.W, x: 0, y: 0 }, k.c.ground) +
    raw(
      `<rect width="${k.W}" height="${k.H}" fill="${k.c.ground.slice(0, 7)}" fill-opacity="${WASH}"/>`
    )
  );
};
