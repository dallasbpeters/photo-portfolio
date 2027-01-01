import type { ThemeSheet } from "./themeSheet";
import type { Spread } from "./themeSpread";

/**
 * How the pictures in a theme are drawn. Flat in all of them: the themes sit
 * on flat color, and a soft or shaded picture looks pasted on.
 */
export const FLAT_LOOK =
  "A bold flat illustration in a few large, simple shapes with clean edges and solid colors. No shading, gradient, outline or texture, and no laboratory equipment.";

/** What the picture has to do in its layout, added to how it is drawn. */
export const PLACE: Record<Exclude<PictureUse, "none">, string> = {
  cutout:
    "One object alone, whole, in the middle of a plain flat ground. Nothing touches the edges, and there is no floor, shadow or second thing.",
  flat: "One object alone, whole, in the middle of a plain flat ground. Nothing touches the edges, and there is no floor, shadow or second thing.",
  photo:
    "The picture fills the whole frame, edge to edge, with its subject a little off the middle.",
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
  id: string;
  label: string;
  picture: PictureUse;
}

export interface CoverTheme {
  about: string;
  bare: (s: ThemeSheet, layout: ThemeLayout) => void;
  id: string;
  layouts: readonly ThemeLayout[];
  /** How a picture is drawn for it, where it has room for one. */
  look?: string;
  name: string;
  /** Its words and its picture in a banner or a story. */
  spread: Spread;
}
