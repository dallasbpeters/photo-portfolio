import { stack } from "./layoutParts";
import type { Layout, LayoutKit } from "./layoutTool";
import { columnsFor as areaColumnsFor, photoCells } from "./photoArea";

/** How many columns `n` pictures take in a `w` × `h` box. */
export const columnsFor = (n: number, w: number, h: number): number =>
  areaColumnsFor(n, w, h);

/**
 * Photo grid: every picture the layout has (the main one and the "More
 * photos"), in an even grid beside or under the words. With none chosen,
 * four tinted places show where they go.
 */

const EMPTY_PLACES = 4;

const grid = (
  k: LayoutKit,
  box: { h: number; w: number; x: number; y: number }
): string =>
  photoCells(
    k,
    k.photos.length > 0
      ? k.photos
      : Array.from({ length: EMPTY_PLACES }, () => ({
          picture: null,
          slot: 0,
        })),
    box,
    k.c.muted
  );

const photoGrid = (k: LayoutKit): string => {
  const { m, u, W, H } = k;
  if (k.wide) {
    // The Layout section's photo size gives the grid more or less room.
    const words = W * Math.min(0.75, Math.max(0.2, 1 - 0.64 * k.picShare));
    return (
      stack(k, { h: H - m * 2, w: words - m, x: m, y: m }, u * 9) +
      grid(k, { h: H - m * 2, w: W - words - m * 2, x: words + m, y: m })
    );
  }
  const words = H * Math.min(0.7, Math.max(0.16, 1 - 0.7 * k.picShare));
  return (
    stack(k, { h: words - m, w: W - m * 2, x: m, y: m }, u * 8) +
    grid(k, { h: H - words - m, w: W - m * 2, x: m, y: words })
  );
};

export const PHOTO_GRID: Layout = {
  draw: photoGrid,
  id: "photo-grid",
  label: "Photo grid",
  picture: "photo",
  words: {
    body: "Six frames from one morning on the north shore.",
    headline: "A morning in pictures",
    kicker: "Contact sheet",
  },
};
