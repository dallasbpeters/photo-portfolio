import type { ThemeSheet } from "./themeSheet";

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
  id: string;
  label: string;
  picture: PictureUse;
}

export interface CoverTheme {
  about: string;
  bare: (s: ThemeSheet, layout: ThemeLayout) => void;
  id: string;
  layouts: readonly ThemeLayout[];
  /** How a picture is drawn for it, in place of the usual cover style. */
  look: string;
  name: string;
}
