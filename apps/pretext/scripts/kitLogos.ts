import { readFile, writeFile } from "node:fs/promises";

/**
 * The kit's logos, kept as the app's own SVG files beside its stylesheet:
 * public/brand/kit-logo-on-light.svg and kit-logo-on-dark.svg, which the
 * app's <Logo> draws (src/kit/Logo.tsx). Synced with the styles from the
 * component feed; the saved files are what ships when the feed can't be
 * reached, as the saved stylesheet is.
 */

export interface KitLogo {
  label: string;
  url: string;
}

/** A logo for dark grounds, by its label or file name. */
const ON_DARK = /on[ -]?dark|white|reverse|knock/i;
const SVG_OPEN = /<svg[\s>]/i;

const savedLogo = (tone: "on-dark" | "on-light") =>
  new URL(`../public/brand/kit-logo-${tone}.svg`, import.meta.url);

/** The light-ground and dark-ground logos, the first of each in the kit. */
export const pickLogos = (
  logos: readonly KitLogo[]
): { onDark: KitLogo | null; onLight: KitLogo | null } => {
  const dark = (logo: KitLogo) => ON_DARK.test(`${logo.label} ${logo.url}`);
  return {
    onDark: logos.find(dark) ?? null,
    onLight: logos.find((logo) => !dark(logo)) ?? null,
  };
};

export const fetchSvg = async (url: string): Promise<string> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) {
    throw new Error(`Logo returned HTTP ${response.status}`);
  }
  const svg = await response.text();
  if (!SVG_OPEN.test(svg)) {
    throw new Error(`${url} is not an SVG`);
  }
  return svg;
};

/** Writes a file only when it changed, so the dev server isn't reloaded. */
const keep = async (file: URL, svg: string) => {
  const saved = await readFile(file, "utf8").catch(() => "");
  if (saved !== svg) {
    await writeFile(file, svg);
  }
};

/** The kit's logo for one ground: the light one stands in for a missing dark one. */
export const logoFor = (
  logos: readonly KitLogo[],
  tone: "on-dark" | "on-light"
): KitLogo | null => {
  const { onDark, onLight } = pickLogos(logos);
  return tone === "on-dark" ? (onDark ?? onLight) : (onLight ?? onDark);
};

/** Brings the saved logo files up to the kit's. */
export const syncLogos = async (logos: readonly KitLogo[]): Promise<void> => {
  const { onDark, onLight } = pickLogos(logos);
  const light = onLight ?? onDark;
  if (!light) {
    throw new Error("The kit has no SVG logo");
  }
  const lightSvg = await fetchSvg(light.url);
  const darkSvg = onDark ? await fetchSvg(onDark.url) : lightSvg;
  await keep(savedLogo("on-light"), lightSvg);
  await keep(savedLogo("on-dark"), darkSvg);
};
