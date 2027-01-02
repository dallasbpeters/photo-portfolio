import type { ThemeSheet } from "./themeSheet";
import type { Spread } from "./themeSpread";

/** What the picture has to do in its layout, added to how it is drawn. */
export const PLACE: Record<Exclude<PictureUse, "none">, string> = {
  cutout:
    "The subject stands alone in the middle of a plain flat ground, clear of all four edges, with nothing behind or under it. People end in one clean cut at the waist.",
  flat: "The subject stands alone in the middle of a plain flat ground, clear of all four edges, with nothing behind or under it. People who aren't shown whole end in one clean cut at the waist.",
  photo:
    "The picture fills the whole frame, edge to edge, with heads and anything that matters well inside it.",
};

/** How a layout uses its picture, and so what a picture drawn for it is. */
export type PictureUse = "cutout" | "flat" | "none" | "photo";

export interface ThemeLayout {
  /**
   * The same layout with nothing written on it. Left out, the theme's own
   * stands in: a cover with no words is a finished picture, never a layout
   * with holes where the words would be.
   */
  bare?: (s: ThemeSheet) => void;
  build: (s: ThemeSheet) => void;
  /** Where the words stand over the picture, for it to leave empty. */
  clear?: string;
  id: string;
  label: string;
  picture: PictureUse;
}

export interface CoverTheme {
  about: string;
  bare: (s: ThemeSheet, layout: ThemeLayout) => void;
  /** How it draws a picture, in a word or two. */
  draws: string;
  /** Which of the shared drawings it opens on, so no two open on the same. */
  first?: number;
  id: string;
  /** How many colors a picture in it is drawn in; left out, all of them. */
  inks?: 1 | 2;
  layouts: readonly ThemeLayout[];
  /** How it draws a picture, for the model: see themeLooks.ts. */
  look: string;
  name: string;
  /** Its words and its picture in a banner or a story. */
  spread: Spread;
}
