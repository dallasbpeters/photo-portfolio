import { numOr } from "../generators/cellField";
import { photo } from "./layoutKit";
import { stack } from "./layoutParts";
import type { Layout, LayoutKit } from "./layoutTool";

/**
 * Photo grid: every picture the layout has (the main one and the "More
 * photos"), in an even grid beside or under the words. With none chosen,
 * four tinted places show where they go.
 */

const EMPTY_PLACES = 4;

/** The columns that make the cells most nearly square in this box. */
export const columnsFor = (n: number, w: number, h: number): number => {
  let best = 1;
  let bestMiss = Number.POSITIVE_INFINITY;
  for (let cols = 1; cols <= n; cols += 1) {
    const rows = Math.ceil(n / cols);
    const miss = Math.abs(Math.log(w / cols / (h / rows)));
    if (miss < bestMiss) {
      best = cols;
      bestMiss = miss;
    }
  }
  return best;
};

const grid = (
  k: LayoutKit,
  box: { h: number; w: number; x: number; y: number }
): string => {
  const places =
    k.photos.length > 0
      ? k.photos
      : Array.from({ length: EMPTY_PLACES }, () => ({
          picture: null,
          slot: 0,
        }));
  const n = places.length;
  const gap = (numOr(k.v.picGap, 15) * k.u) / 10;
  const cols =
    k.gridCols > 0 ? Math.min(n, k.gridCols) : columnsFor(n, box.w, box.h);
  const rows = Math.ceil(n / cols);
  const w = (box.w - gap * (cols - 1)) / cols;
  const h = (box.h - gap * (rows - 1)) / rows;
  return places
    .map((place, i) => {
      const row = Math.floor(i / cols);
      // The last row, when short, is centred under the rest.
      const inRow = row === rows - 1 ? n - row * cols : cols;
      const indent = ((cols - inRow) * (w + gap)) / 2;
      const col = i % cols;
      return photo(
        place.picture,
        {
          h,
          w,
          x: box.x + indent + col * (w + gap),
          y: box.y + row * (h + gap),
        },
        k.c.muted,
        "rect",
        0,
        "cover",
        place.slot
      );
    })
    .join("");
};

const photoGrid = (k: LayoutKit): string => {
  const { m, u, W, H } = k;
  if (k.wide) {
    const words = W * 0.36;
    return (
      stack(k, { h: H - m * 2, w: words - m, x: m, y: m }, u * 9) +
      grid(k, { h: H - m * 2, w: W - words - m * 2, x: words + m, y: m })
    );
  }
  const words = H * 0.3;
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
