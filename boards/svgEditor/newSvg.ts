/**
 * A new, empty SVG to draw in: the sizes offered, and the blank file. The
 * file starts inside the item, as a data URL, so the editor opens on it at
 * once; the first Save stores it in the blob store like any other edit.
 */

export interface SvgSize {
  height: number;
  label: string;
  width: number;
}

export const SVG_SIZES: SvgSize[] = [
  { height: 1080, label: "Square", width: 1080 },
  { height: 1350, label: "Portrait post", width: 1080 },
  { height: 1920, label: "Story", width: 1080 },
  { height: 1080, label: "Wide", width: 1920 },
  { height: 1056, label: "Letter", width: 816 },
  { height: 512, label: "Icon", width: 512 },
];

/** The largest a new drawing is placed on the board, on its long side. */
const PLACED_SIDE = 480;

/** Whole pixels, at least 1, at most 20 000: a size a file can say. */
export const clampSide = (n: number): number =>
  Math.min(20_000, Math.max(1, Math.round(Number.isFinite(n) ? n : 1)));

/** An empty drawing of this size, with nothing on it. */
export const blankSvg = (width: number, height: number): string => {
  const w = clampSide(width);
  const h = clampSide(height);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"></svg>`;
};

export const svgDataUrl = (svg: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** How big the new item sits on the board: its shape, at most PLACED_SIDE. */
export const placedSize = (
  width: number,
  height: number
): { height: number; width: number } => {
  const scale = Math.min(1, PLACED_SIDE / Math.max(width, height));
  return {
    height: Math.round(height * scale),
    width: Math.round(width * scale),
  };
};
