import type {
  BrandKitDoc,
  PaletteEntry,
  TypefaceEntry,
} from "../../../config/brandKit.js";
import { formatOklch, hexToOklch } from "../../lib/oklch";

/**
 * What the brand guide shows for a kit, worked out from the kit: colors
 * sorted into brand, neutral and signal groups by their role, each color's
 * values in every format a designer asks for, and which ink reads on it.
 */

export type ColorGroup = "brand" | "neutral" | "signal";

const NEUTRAL =
  /neutral|grey|gray|surface|background|bg|paper|ink|text|base|border|line|mist|stone|snow/i;
const SIGNAL =
  /signal|success|warning|error|danger|alert|info|positive|negative|status/i;

export const groupOf = (entry: PaletteEntry): ColorGroup => {
  const words = `${entry.role} ${entry.name}`;
  if (SIGNAL.test(words)) {
    return "signal";
  }
  if (NEUTRAL.test(words)) {
    return "neutral";
  }
  // Untagged, but nearly colorless: a neutral whatever it's called.
  const c = hexToOklch(entry.value)?.c ?? 0;
  return c < 0.03 ? "neutral" : "brand";
};

export const groupPalette = (
  palette: PaletteEntry[]
): Record<ColorGroup, PaletteEntry[]> => {
  const groups: Record<ColorGroup, PaletteEntry[]> = {
    brand: [],
    neutral: [],
    signal: [],
  };
  for (const entry of palette) {
    groups[groupOf(entry)].push(entry);
  }
  // Kept in the kit's own order: sorting the palette is the designer's call.
  return groups;
};

export interface ColorValues {
  hex: string;
  oklch: string;
  rgb: string;
}

export const valuesOf = (hex: string): ColorValues => {
  const h = hex.replace("#", "").slice(0, 6);
  const n = (i: number) => Number.parseInt(h.slice(i, i + 2), 16);
  const oklch = hexToOklch(hex);
  return {
    hex: `#${h.toUpperCase()}`,
    oklch: oklch ? formatOklch(oklch) : "",
    rgb: `${n(0)}, ${n(2)}, ${n(4)}`,
  };
};

/** Dark ink on light colors, light on dark, decided in OKLCH lightness. */
export const inkOn = (hex: string): "dark" | "light" =>
  (hexToOklch(hex)?.l ?? 0) > 0.68 ? "dark" : "light";

const HEAD_ROLE = /head|display|title/i;
const BODY_ROLE = /body|text|copy|paragraph/i;
const MONO_ROLE = /mono|code/i;

/**
 * Which of a kit's loadable fonts is for headlines and which for body copy,
 * by the role written on each. Without roles, the first is the headline face
 * and the next one the body face.
 */
export const brandFaces = (
  doc: Pick<BrandKitDoc, "typefaces"> | null | undefined
): {
  body: TypefaceEntry | null;
  headline: TypefaceEntry | null;
  mono: TypefaceEntry | null;
} => {
  const all = (doc?.typefaces ?? []).filter((f) => f.ref);
  // The code face: hex values, tokens and file previews, never the prose.
  const mono = all.find((f) => MONO_ROLE.test(f.role)) ?? null;
  const faces = all.filter((f) => f !== mono);
  const byRoleHead = faces.find((f) => HEAD_ROLE.test(f.role));
  const byRoleBody = faces.find((f) => BODY_ROLE.test(f.role));
  const headline = byRoleHead ?? faces.find((f) => f !== byRoleBody) ?? null;
  const body =
    byRoleBody ?? faces.find((f) => f !== headline) ?? headline ?? null;
  return { body, headline, mono };
};

const lightness = (hex: string) => hexToOklch(hex)?.l ?? 0;

/**
 * The brand's paper and ink: its lightest and darkest neutrals, but only when
 * they're light and dark enough to be read on. A kit whose one neutral is a
 * mid grey (#ccc) gave the same grey for both, and the guide set grey text on
 * a grey page. Null means "use the default".
 */
export const paperAndInk = (
  palette: PaletteEntry[]
): { ink: string | null; paper: string | null } => {
  const neutrals = groupPalette(palette).neutral.map((n) => n.value);
  const byLight = [...neutrals].sort((a, b) => lightness(b) - lightness(a));
  const [lightest] = byLight;
  const darkest = byLight.at(-1);
  return {
    ink: darkest && lightness(darkest) <= 0.35 ? darkest : null,
    paper: lightest && lightness(lightest) >= 0.9 ? lightest : null,
  };
};

const TOKEN_PREFIX = /^-*(op-)?(colou?r-)?/i;
const TOKEN_SUFFIX = /-(original|base|default)$/i;
const DASHES = /[-_]+/g;

/**
 * A color's name as a person would say it. Kits imported from CSS carry the
 * variable's name ("op-color-primary-original"), which reads as code and
 * wraps over three lines on a card.
 */
export const colorName = (entry: PaletteEntry): string => {
  const plain = entry.name
    .trim()
    .replace(TOKEN_PREFIX, "")
    .replace(TOKEN_SUFFIX, "")
    .replace(DASHES, " ")
    .trim();
  return plain ? plain.charAt(0).toUpperCase() + plain.slice(1) : "";
};
