/**
 * Where each piece sits in the In use collage (GuideReel's "collage" mode),
 * after Perplexity's brand hub: pieces of mixed sizes spread along a wide
 * strip in two staggered bands, each at its own depth, so that as the strip
 * scrolls the deeper ones drift against it and the strip reads as layers.
 *
 * Pure and deterministic, so a guide lays out the same on every load and a
 * test can pin it. Every size is in pixels, from the strip's height.
 */

export interface CollagePiece {
  h: number;
  w: number;
  x: number;
  y: number;
  /** Depth, 0 to 0.08: how far it drifts against the scroll. */
  z: number;
}

/** Each piece's width, as a share of the strip's height, in turn. */
const WIDTHS = [0.95, 0.72, 0.85, 0.62, 1.05, 0.68, 0.8, 0.74];
/** How far down its band each piece sits, as a share of the band, in turn. */
const DROPS = [0.15, 0.7, 0.35, 0.9, 0.05, 0.55, 0.25, 0.8];
/** Each piece's depth, in turn. */
const DEPTHS = [0.02, 0.06, 0.04, 0.08, 0.03, 0.07, 0.05, 0.02];
/** Room between pieces, as a share of the strip's height. */
const GAP = 0.05;
/** The share of the strip one band may use, top and bottom. */
const BAND = 0.48;

const at = <T>(list: T[], i: number): T => list[i % list.length] as T;

/**
 * The pieces placed, from each one's shape (width over height), and the
 * strip's whole width. A piece goes into whichever band ends sooner, so the
 * two bands stay level and the pieces alternate, overlapping in x.
 */
export const layoutCollage = (
  ratios: number[],
  height: number
): { pieces: CollagePiece[]; width: number } => {
  const gap = GAP * height;
  const bandH = BAND * height;
  // Where each band ends; the bottom one starts a step in, so the two stagger.
  const ends: [number, number] = [0, gap * 3];
  const pieces = ratios.map((given, i) => {
    const ratio = given > 0 && Number.isFinite(given) ? given : 4 / 3;
    let w = at(WIDTHS, i) * height;
    let h = w / ratio;
    // A tall piece is narrowed until it fits its band.
    if (h > bandH) {
      h = bandH;
      w = h * ratio;
    }
    const band = ends[0] <= ends[1] ? 0 : 1;
    const top = band === 0 ? 0 : height - bandH;
    const room = Math.max(0, bandH - h);
    const x = (ends[band] ?? 0) + (i === 0 ? 0 : gap);
    ends[band] = x + w;
    return {
      h: Math.round(h),
      w: Math.round(w),
      x: Math.round(x),
      y: Math.round(top + room * at(DROPS, i)),
      z: at(DEPTHS, i),
    };
  });
  return {
    pieces,
    width: Math.round(Math.max(0, ...pieces.map((p) => p.x + p.w))),
  };
};
