import type { CSSProperties } from "react";
import type { PaletteEntry } from "../../../config/brandKit.js";
import { contrastRatio } from "../../../config/theme.js";
import { formatOklch, hexToOklch } from "../../lib/oklch";
import { groupPalette, paperAndInk } from "./guideModel";

const words = (value: string) =>
  value.toLowerCase().replace(/[-_]+/g, " ").trim();

/** Explicit roles win over names and palette-order fallbacks. */
const colorFor = (palette: PaletteEntry[], roles: string[]) => {
  for (const field of ["role", "name"] as const) {
    for (const role of roles) {
      const match = palette.find((entry) => words(entry[field]) === role);
      if (match) {
        return match.value;
      }
    }
  }
};

/** Prefer a readable kit color; black/white are only for incomplete palettes. */
export const readableOn = (background: string, candidates: string[]) => {
  const ranked = [...new Set(candidates)].sort(
    (a, b) => contrastRatio(background, b) - contrastRatio(background, a)
  );
  const [best] = ranked;
  if (best && contrastRatio(background, best) >= 4.5) {
    return best;
  }
  return contrastRatio(background, "#ffffff") >
    contrastRatio(background, "#000000")
    ? "#ffffff"
    : "#000000";
};

/** A kit hex as the OKLCH the kit editor shows; other values pass through. */
const asOklch = (value: string) => {
  const color = hexToOklch(value);
  return color ? formatOklch(color) : value;
};

/**
 * Guide-only tokens: never change the site's or canvas's theme. The colors
 * are worked out on the kit's hex (contrast), then written as OKLCH.
 */
export const guideTheme = (palette: PaletteEntry[]): CSSProperties =>
  Object.fromEntries(
    Object.entries(guideColors(palette)).map(([token, value]) => [
      token,
      asOklch(value),
    ])
  ) as CSSProperties;

/** The guide tokens in the kit's hex, before they become OKLCH. */
export const guideColors = (
  palette: PaletteEntry[]
): Record<string, string> => {
  const colors = palette.map((entry) => entry.value);
  const neutrals = paperAndInk(palette);
  const background =
    colorFor(palette, ["background", "bg", "paper", "surface", "base"]) ??
    neutrals.paper ??
    "#f6f6f3";
  const ink =
    colorFor(palette, ["ink", "text", "foreground", "body text"]) ??
    readableOn(background, colors);
  const accent =
    colorFor(palette, ["accent", "primary", "brand"]) ??
    groupPalette(palette).brand[0]?.value ??
    ink;
  const button =
    colorFor(palette, ["button", "button background", "button fill", "cta"]) ??
    accent;
  return {
    "--guide-accent": accent,
    "--guide-accent-ink":
      contrastRatio(background, accent) >= 4.5 ? accent : ink,
    "--guide-bg": background,
    "--guide-button": button,
    "--guide-button-ink":
      colorFor(palette, [
        "button text",
        "button ink",
        "on primary",
        "on accent",
      ]) ?? readableOn(button, [ink, background, ...colors]),
    "--guide-ink": ink,
    "--guide-muted":
      colorFor(palette, ["muted text", "secondary text"]) ??
      "color-mix(in oklch, var(--guide-ink) 70%, var(--guide-bg))",
    "--guide-rule":
      colorFor(palette, ["border", "line", "rule"]) ??
      "color-mix(in oklch, var(--guide-ink) 18%, var(--guide-bg))",
    "--guide-signal":
      colorFor(palette, ["error", "danger", "negative"]) ?? accent,
    "--guide-surface": colorFor(palette, ["surface", "panel"]) ?? background,
  };
};
