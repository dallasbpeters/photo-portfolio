import { docsSlugOf } from "./docsSite.js";

/**
 * The brand films the app can render again, by kit: which Remotion bundle
 * holds the film and which composition in it. The films live outside this
 * repo (~/Development/viaskai-reel-assets); each project's `npm run
 * ship-bundle` uploads its bundle to blob storage as film-bundles/<bundle>-….tgz
 * (the newest is used),
 * and api/brand-kits/film-render.ts renders from that on Vercel Sandbox.
 *
 * A render is given the kits' current logos (`logos`), so a logo changed in
 * the kit is in the next film with nothing rebuilt.
 */
export interface KitFilmRecipe {
  bundle: "film" | "reel";
  composition: string;
  label: string;
}

export const KIT_FILMS: Record<string, KitFilmRecipe> = {
  pretext: {
    bundle: "reel",
    composition: "Film16x9",
    label: "pretext brand film",
  },
  viaskai: {
    bundle: "film",
    composition: "Film16x9",
    label: "viaskai brand film",
  },
};

/** Each film's logo inputs: the input's name, and the kit it comes from. */
export const FILM_LOGOS = {
  pretextLogoSvg: "pretext",
  viaskaiLogoSvg: "viaskai",
} as const;

/** The logo a film draws: the kit's "Logo on light". */
export const FILM_LOGO_LABEL = /^logo on light$/i;

export const kitFilmOf = (kitName: string): KitFilmRecipe | null =>
  KIT_FILMS[docsSlugOf(kitName)] ?? null;
