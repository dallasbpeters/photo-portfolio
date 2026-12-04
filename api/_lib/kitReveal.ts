import { docsSlugOf } from "../../config/docsSite.js";
import { CLOUD_SPRITES } from "../../scripts/viaskai-logo/clouds.mjs";
import { buildReveal } from "../../scripts/viaskai-logo/reveal.mjs";
import { loadKits } from "./brandKitStore.js";
import type { getSql } from "./db.js";

/**
 * The animated viaskai logo, built from the kit's main logo when it is asked
 * for. /brand/viaskai-reveal.svg is rewritten here (vercel.json), so an edit
 * to the kit's logo is in the animation as soon as the cache turns over.
 *
 * Public: the answer is only the drawn logo, which is public anyway. No other
 * part of the kit leaves this file.
 */

const SVG_FILE = /\.svg(?:$|[?#])/i;
/** As the Pretext app and the docs pick a logo for dark grounds. */
const ON_DARK = /on[ -]?dark|white|reverse|knock/i;
/** The animated logo is itself in the kit; it is never its own source. */
const SELF = /viaskai-reveal\.svg/;
/** A logo is a few KB; anything far bigger is not one. */
const MAX_LOGO_BYTES = 512 * 1024;
const FETCH_MS = 8000;

/** The kits whose main logo can be animated, by docs slug. */
export const REVEAL_KITS = new Set(["viaskai"]);

interface Logo {
  label: string;
  url: string;
}

/** The kit's main logo: the first SVG one that is not for dark grounds. */
export const mainLogo = (logos: Logo[]): Logo | null =>
  logos.find(
    (logo) =>
      SVG_FILE.test(logo.url) &&
      !SELF.test(logo.url) &&
      !ON_DARK.test(`${logo.label} ${logo.url}`)
  ) ?? null;

const fetchLogo = async (url: string): Promise<string> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_MS) });
  if (!response.ok) {
    throw new Error(`The logo file returned HTTP ${response.status}`);
  }
  const text = await response.text();
  if (text.length > MAX_LOGO_BYTES) {
    throw new Error("The logo file is too big to be a logo");
  }
  return text;
};

/**
 * The animated SVG for the kit with this slug. Throws when the kit, its logo
 * or the logo's shape is wrong, so the caller can keep the last good one.
 */
export const kitReveal = async (
  sql: ReturnType<typeof getSql>,
  slug: string,
  /** "white": the all-white version, for dark grounds. */
  tone?: "white"
): Promise<string> => {
  const kits = await loadKits(sql);
  const kit = kits.find((k) => docsSlugOf(k.name) === slug);
  if (!kit) {
    throw new Error(`No kit "${slug}"`);
  }
  const logo = mainLogo(kit.resolvedDoc.logos);
  if (!logo) {
    throw new Error(`Kit "${slug}" has no SVG logo for light grounds`);
  }
  return buildReveal(await fetchLogo(logo.url), CLOUD_SPRITES, { tone });
};
