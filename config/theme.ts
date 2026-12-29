/**
 * The editable presentation layer: fonts and colors an admin can change from
 * the settings panel without a deploy.
 *
 * Kept beside config/sites.ts and dependency-free so the browser, the
 * serverless functions and vite.config.ts can all import it.
 */
/** biome-ignore-all lint/suspicious/noUnnecessaryConditions: reasons */

import type { FontId } from "./fontId.ts";
// A cycle (fontRef reads FONT_CHOICES), safe because neither module uses the
// other until a function is called.
import { isFontRef } from "./fontRef.ts";
import { PIN_KINDS, type PinKind } from "./pinKinds.ts";
import { STATIC_FONTS } from "./staticFonts.ts";

export type { FontId } from "./fontId.ts";

export interface FontChoice {
  /**
   * Where the family belongs in the settings: body sans, body serif, or
   * display — faces made for titles (condensed, poster, display serifs) that
   * would be a poor body text and are only offered for the display slot.
   */
  category: "sans" | "serif" | "display";
  /**
   * The weights a static family ships, lowest first; absent for a variable
   * family, which covers its whole `weight` range. A static family is loaded
   * cut by cut and set with `font-weight`, so anything that offers a weight
   * has to offer one of these.
   */
  cuts?: number[];
  id: FontId;
  /** Whether the family ships an italic. */
  italic: boolean;
  /** Shown in the settings dropdown. */
  label: string;
  /** The value written into --font-sans / --font-serif. */
  stack: string;
  /**
   * The family's variable `wght` axis, copied from its @fontsource metadata.
   *
   * Recorded because a browser silently clamps a weight outside the axis:
   * asking Playfair Display for 300 draws 400. Anything offering a weight
   * picker has to cut the list to this range, or half the options do nothing.
   */
  weight: { max: number; min: number };
}

/**
 * Curated rather than free-text: every entry is self-hosted through
 * @fontsource, so there is no third-party request and no flash of unstyled
 * text, and an admin cannot land on a family that fails to load.
 *
 * Adding a font means adding the package, an entry here, and a line in
 * FONT_LOADERS (theme/fonts.ts). That deploy is the deliberate cost of
 * never shipping a broken font.
 */
export const FONT_CHOICES: FontChoice[] = [
  {
    category: "display",
    id: "climate-crisis",
    italic: false,
    label: "Climate Crisis",
    stack: '"Climate Crisis Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 400, min: 400 },
  },
  {
    category: "display",
    id: "exposure",
    italic: false,
    label: "Exposure",
    stack: '"Exposure[0]", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 400, min: 400 },
  },
  {
    category: "sans",
    id: "figtree",
    italic: true,
    label: "Figtree",
    stack: '"Figtree", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 900, min: 300 },
  },
  {
    category: "sans",
    id: "plus-jakarta-sans",
    italic: true,
    label: "Plus Jakarta Sans",
    stack: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 800, min: 200 },
  },
  {
    category: "sans",
    id: "mulish",
    italic: true,
    label: "Mulish",
    stack: '"Mulish Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 1000, min: 200 },
  },
  {
    category: "sans",
    id: "geist",
    italic: false,
    label: "Geist",
    stack: '"Geist Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 900, min: 100 },
  },
  {
    category: "sans",
    id: "inter",
    italic: true,
    label: "Inter",
    stack: '"Inter Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 900, min: 100 },
  },
  {
    category: "sans",
    id: "space-grotesk",
    italic: false,
    label: "Space Grotesk",
    stack: '"Space Grotesk Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 700, min: 300 },
  },
  {
    category: "sans",
    id: "manrope",
    italic: false,
    label: "Manrope",
    stack: '"Manrope Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 800, min: 200 },
  },
  {
    category: "serif",
    id: "playfair-display",
    italic: true,
    label: "Playfair Display",
    stack: '"Playfair Display Variable", Georgia, serif',
    weight: { max: 900, min: 400 },
  },
  {
    category: "serif",
    id: "fraunces",
    italic: true,
    label: "Fraunces",
    stack: '"Fraunces Variable", Georgia, serif',
    weight: { max: 900, min: 100 },
  },
  {
    category: "serif",
    id: "cormorant-garamond",
    italic: true,
    label: "Cormorant Garamond",
    stack: '"Cormorant Garamond Variable", Georgia, serif',
    weight: { max: 700, min: 300 },
  },
  {
    category: "sans",
    id: "familjen-grotesk",
    italic: true,
    label: "Familjen Grotesk",
    stack: '"Familjen Grotesk Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 700, min: 400 },
  },
  {
    category: "sans",
    id: "inclusive-sans",
    italic: true,
    label: "Inclusive Sans",
    stack: '"Inclusive Sans Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 700, min: 300 },
  },
  /*
   * Text faces chosen for long reading as much as headings: proposals,
   * reviews and CMS pages set whole documents in them.
   */
  {
    category: "sans",
    id: "instrument-sans",
    italic: true,
    label: "Instrument Sans",
    stack: '"Instrument Sans Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 700, min: 400 },
  },
  {
    category: "sans",
    id: "hanken-grotesk",
    italic: true,
    label: "Hanken Grotesk",
    stack: '"Hanken Grotesk Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 900, min: 100 },
  },
  {
    category: "sans",
    id: "schibsted-grotesk",
    italic: true,
    label: "Schibsted Grotesk",
    stack: '"Schibsted Grotesk Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 900, min: 400 },
  },
  {
    category: "sans",
    id: "public-sans",
    italic: true,
    label: "Public Sans",
    stack: '"Public Sans Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 900, min: 100 },
  },
  {
    category: "sans",
    id: "ibm-plex-sans",
    italic: true,
    label: "IBM Plex Sans",
    stack: '"IBM Plex Sans Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 700, min: 100 },
  },
  {
    category: "sans",
    id: "dm-sans",
    italic: true,
    label: "DM Sans",
    stack: '"DM Sans Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 1000, min: 100 },
  },
  {
    category: "sans",
    id: "inter-tight",
    italic: true,
    label: "Inter Tight",
    stack: '"Inter Tight Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 900, min: 100 },
  },
  {
    category: "sans",
    id: "onest",
    italic: false,
    label: "Onest",
    stack: '"Onest Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 900, min: 100 },
  },
  {
    category: "sans",
    id: "libre-franklin",
    italic: true,
    label: "Libre Franklin",
    stack: '"Libre Franklin Variable", ui-sans-serif, system-ui, sans-serif',
    weight: { max: 900, min: 100 },
  },
  {
    category: "serif",
    id: "newsreader",
    italic: true,
    label: "Newsreader",
    stack: '"Newsreader Variable", Georgia, serif',
    weight: { max: 800, min: 200 },
  },
  {
    category: "serif",
    id: "source-serif-4",
    italic: true,
    label: "Source Serif 4",
    stack: '"Source Serif 4 Variable", Georgia, serif',
    weight: { max: 900, min: 200 },
  },
  {
    category: "serif",
    id: "literata",
    italic: true,
    label: "Literata",
    stack: '"Literata Variable", Georgia, serif',
    weight: { max: 900, min: 200 },
  },
  {
    category: "serif",
    id: "eb-garamond",
    italic: true,
    label: "EB Garamond",
    stack: '"EB Garamond Variable", Georgia, serif',
    weight: { max: 800, min: 400 },
  },
  {
    category: "serif",
    id: "crimson-pro",
    italic: true,
    label: "Crimson Pro",
    stack: '"Crimson Pro Variable", Georgia, serif',
    weight: { max: 900, min: 200 },
  },
];

FONT_CHOICES.push(...STATIC_FONTS);

export const SANS_FONTS = FONT_CHOICES.filter((f) => f.category === "sans");
export const SERIF_FONTS = FONT_CHOICES.filter((f) => f.category === "serif");
/** Titles may be set in any family, display faces first. */
export const DISPLAY_FONTS = [
  ...FONT_CHOICES.filter((f) => f.category === "display"),
  ...SANS_FONTS,
  ...SERIF_FONTS,
];
/** The static families, by the @fontsource package name (which is the id). */
export const isStaticFont = (font: FontChoice): boolean =>
  Array.isArray(font.cuts);

export const findFont = (id: string | undefined): FontChoice | undefined =>
  FONT_CHOICES.find((f) => f.id === id);

/**
 * A site font: one of the app's own (an id from FONT_CHOICES), or a font ref
 * from the font picker used everywhere else (config/fontRef.ts: Google,
 * Fontshare, Adobe, an upload, a brand kit's face).
 */
export type ThemeFont = FontId | (string & {});

/** The value as a site font, or undefined when it is neither kind. */
export const themeFontOf = (value: unknown): ThemeFont | undefined => {
  if (typeof value !== "string") {
    return;
  }
  return findFont(value)?.id ?? (isFontRef(value) ? value : undefined);
};

/**
 * Everything an admin may restyle. Deliberately small: these three drive the
 * existing @theme custom properties, so there is no combination that leaves the
 * site unstyled — only ones that leave it ugly, which `contrastRatio` warns about.
 */
export interface SiteTheme {
  /** Hero wordmark and highlights. Replaces the old hard-coded Tailwind class. */
  accent: string;
  background: string;
  /**
   * The brand kit the site's typography comes from: its headline and body
   * faces and its type scale (config/siteType.ts). Null sets the site in the
   * three fonts below.
   */
  brandKitId: string | null;
  /**
   * Titles: the proposal's title and clause headings, and anything else set
   * in display type. Any family, so a condensed sans can head a body set in
   * a wider one. Falls back to the sans when unset.
   */
  displayFont: ThemeFont;
  foreground: string;
  /**
   * The fill of each kind of review note. Its number and ring are drawn in
   * black or white, whichever reads better on it (inkOn), so no choice here
   * can make a number unreadable.
   */
  pinColors: Record<PinKind, string>;
  sansFont: ThemeFont;
  serifFont: ThemeFont;
  /**
   * Every text size, as a percent of the sizes in index.css: 100 is those
   * sizes, 110 makes each one a tenth bigger. Sets --text-root, which each
   * --text-* step is a multiple of.
   */
  textScale: number;
}

/** The text scale's range, in percent, and where a site starts. */
export const TEXT_SCALE = { default: 100, max: 150, min: 75 } as const;

/** A usable text scale, or null. */
export const textScaleOf = (value: unknown): number | null =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= TEXT_SCALE.min &&
  value <= TEXT_SCALE.max
    ? Math.round(value)
    : null;

/** --text-root for a text scale: 1rem at 100. */
export const textRootOf = (scale: number): string => `${scale / 100}rem`;

/**
 * Note colors a site starts with: a different hue per kind, so an issue
 * and a compliment are told apart at a glance.
 */
export const DEFAULT_PIN_COLORS: Record<PinKind, string> = {
  // Violet: no other kind's hue, and not a traffic-light color, so it reads
  // as a category of finding rather than a grade.
  accessibility: "#7c3aed",
  issue: "#dc2626",
  praise: "#16a34a",
  recommendation: "#2563eb",
  suggestion: "#f59e0b",
};

export const DEFAULT_THEME: Record<string, SiteTheme> = {
  addison: {
    accent: "#ffffff",
    background: "#000000",
    brandKitId: null,
    displayFont: "inter",
    foreground: "#ffffff",
    pinColors: DEFAULT_PIN_COLORS,
    sansFont: "inter",
    serifFont: "cormorant-garamond",
    textScale: TEXT_SCALE.default,
  },
  cyan: {
    // Matches the text-cyan-200 the wordmark used before theming moved to the DB.
    accent: "#a5f3fc",
    background: "#000000",
    brandKitId: null,
    displayFont: "inter",
    foreground: "#ffffff",
    pinColors: DEFAULT_PIN_COLORS,
    sansFont: "inter",
    serifFont: "cormorant-garamond",
    textScale: TEXT_SCALE.default,
  },
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const KIT_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && HEX.test(value);

/** sRGB relative luminance, per WCAG. */
const luminance = (hex: string): number => {
  const channel = (n: number): number => {
    const c = n / 255;
    return c <= 0.039_28 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const r = channel(Number.parseInt(hex.slice(1, 3), 16));
  const g = channel(Number.parseInt(hex.slice(3, 5), 16));
  const b = channel(Number.parseInt(hex.slice(5, 7), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/**
 * WCAG contrast ratio, 1–21. Used to warn in the settings panel before an admin
 * saves white-on-white.
 */
export const contrastRatio = (a: string, b: string): number => {
  if (!(isHexColor(a) && isHexColor(b))) {
    return 0;
  }
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

/**
 * Black or white, whichever reads better on `fill`: the number and ring on a
 * note, and any ink set on a colored ground.
 */
export const inkOn = (fill: string): string =>
  contrastRatio(fill, "#ffffff") >= contrastRatio(fill, "#111111")
    ? "#ffffff"
    : "#111111";

const normalizePinColors = (
  raw: unknown,
  fallback: Record<PinKind, string> = DEFAULT_PIN_COLORS
): Record<PinKind, string> => {
  const given = (raw ?? {}) as Partial<Record<PinKind, unknown>>;
  return Object.fromEntries(
    PIN_KINDS.map((kind) => {
      const value = given[kind];
      return [
        kind,
        isHexColor(value)
          ? value
          : (fallback[kind] ?? DEFAULT_PIN_COLORS[kind]),
      ];
    })
  ) as Record<PinKind, string>;
};

/** Discards unknown keys and invalid values, falling back to the site default. */
export const normalizeTheme = (
  raw: unknown,
  fallback: SiteTheme
): SiteTheme => {
  const t = (raw ?? {}) as Partial<SiteTheme>;
  const sansFont = themeFontOf(t.sansFont) ?? fallback.sansFont;
  return {
    accent: isHexColor(t.accent) ? t.accent : fallback.accent,
    background: isHexColor(t.background) ? t.background : fallback.background,
    brandKitId:
      typeof t.brandKitId === "string" && KIT_ID.test(t.brandKitId)
        ? t.brandKitId
        : null,
    // Themes saved before there was a display font head with their sans.
    displayFont: themeFontOf(t.displayFont) ?? fallback.displayFont ?? sansFont,
    foreground: isHexColor(t.foreground) ? t.foreground : fallback.foreground,
    pinColors: normalizePinColors(t.pinColors, fallback.pinColors),
    sansFont,
    serifFont: themeFontOf(t.serifFont) ?? fallback.serifFont,
    textScale:
      textScaleOf(t.textScale) ?? fallback.textScale ?? TEXT_SCALE.default,
  };
};
