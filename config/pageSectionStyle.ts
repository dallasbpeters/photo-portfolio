/**
 * How a page section looks and is laid out: its fill (a color, or a linear
 * or radial gradient), a picture behind it (any image, including one made
 * with the Studio's tools), and where its words sit and how large they are.
 * Every part is optional: a section without them draws as it always did.
 */

export type SectionFillKind = "color" | "linear" | "radial";

export interface SectionFill {
  /** A linear gradient's direction in degrees, 0 pointing up. */
  angle: number;
  /** Two to four stops for a gradient; the first alone for a color. */
  colors: string[];
  kind: SectionFillKind;
}

/**
 * How a Studio picture was made: the tool and every setting, so the section's
 * background opens in the Studio again exactly as it was left.
 */
export interface SectionStudio {
  tool: string;
  values: Record<string, boolean | number | string | null>;
}

export interface SectionImage {
  fit: "cover" | "contain";
  /** 0–100. */
  opacity: number;
  /** Where it is anchored, as CSS background-position words. */
  position: "center" | "top" | "bottom";
  /** Made in the Studio: how, so it can be changed later. */
  studio?: SectionStudio;
  url: string;
}

export const SECTION_ALIGNS = ["left", "center", "right"] as const;
export const SECTION_VALIGNS = ["top", "center", "bottom"] as const;
export const SECTION_SIZES = ["small", "medium", "large", "huge"] as const;
export const SECTION_SPACINGS = [
  "none",
  "compact",
  "normal",
  "spacious",
] as const;

export interface SectionLayout {
  align: (typeof SECTION_ALIGNS)[number];
  /** The heading's size. */
  headingSize: (typeof SECTION_SIZES)[number];
  /**
   * A fixed height in % of the window, its words scrolling inside when they
   * run longer (0: the section grows to fit its words).
   */
  height?: number;
  /** The words' widest line, in rem. */
  maxWidth: number;
  /** The section's least height, in % of the window (0: as tall as its words). */
  minHeight: number;
  padding: (typeof SECTION_SPACINGS)[number];
  valign: (typeof SECTION_VALIGNS)[number];
}

export interface SectionStyle {
  fill?: SectionFill;
  image?: SectionImage;
  layout?: SectionLayout;
}

export const DEFAULT_SECTION_LAYOUT: SectionLayout = {
  align: "left",
  headingSize: "large",
  maxWidth: 64,
  minHeight: 55,
  padding: "normal",
  valign: "center",
};

/** The hero starts smaller than a full section: it sits over the canvas. */
export const DEFAULT_HERO_LAYOUT: SectionLayout = {
  ...DEFAULT_SECTION_LAYOUT,
  headingSize: "medium",
  minHeight: 0,
  valign: "bottom",
};

const MAX_STOPS = 4;
const COLOR =
  /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab)\([^;{}<>]{1,80}\)|var\(--[\w-]{1,60}\)|transparent)$/i;

const oneOf = <T extends string>(list: readonly T[], value: unknown, or: T) =>
  list.includes(value as T) ? (value as T) : or;

const numberIn = (value: unknown, min: number, max: number, or: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : or;

const cleanFill = (raw: unknown): SectionFill | undefined => {
  if (!raw || typeof raw !== "object") {
    return;
  }
  const fill = raw as Partial<SectionFill>;
  const colors = (Array.isArray(fill.colors) ? fill.colors : [])
    .filter((c): c is string => typeof c === "string" && COLOR.test(c.trim()))
    .map((c) => c.trim())
    .slice(0, MAX_STOPS);
  if (colors.length === 0) {
    return;
  }
  const kind = oneOf(
    ["color", "linear", "radial"] as const,
    fill.kind,
    "color"
  );
  return {
    angle: numberIn(fill.angle, 0, 360, 180),
    colors: kind === "color" ? colors.slice(0, 1) : colors,
    kind,
  };
};

const TOKEN = /^[\w-]{1,40}$/;
const MAX_STUDIO_SETTINGS = 200;

const cleanStudioValue = (value: unknown) => {
  if (typeof value === "string") {
    return value.slice(0, 20_000);
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  return typeof value === "boolean" || value === null ? value : undefined;
};

/** How a Studio picture was made, keeping only well-formed settings. */
export const cleanStudio = (raw: unknown): SectionStudio | undefined => {
  if (!raw || typeof raw !== "object") {
    return;
  }
  const { tool, values } = raw as Partial<SectionStudio>;
  if (typeof tool !== "string" || !TOKEN.test(tool)) {
    return;
  }
  const kept: SectionStudio["values"] = {};
  const entries = values && typeof values === "object" ? values : {};
  for (const [key, value] of Object.entries(entries).slice(
    0,
    MAX_STUDIO_SETTINGS
  )) {
    const clean = cleanStudioValue(value);
    if (TOKEN.test(key) && clean !== undefined) {
      kept[key] = clean;
    }
  }
  return { tool, values: kept };
};

const cleanImage = (raw: unknown): SectionImage | undefined => {
  if (!raw || typeof raw !== "object") {
    return;
  }
  const image = raw as Partial<SectionImage>;
  const url = typeof image.url === "string" ? image.url.trim() : "";
  if (!(url.startsWith("https://") || url.startsWith("/"))) {
    return;
  }
  const studio = cleanStudio(image.studio);
  return {
    fit: oneOf(["cover", "contain"] as const, image.fit, "cover"),
    opacity: numberIn(image.opacity, 0, 100, 100),
    position: oneOf(
      ["center", "top", "bottom"] as const,
      image.position,
      "center"
    ),
    ...(studio ? { studio } : {}),
    url: url.slice(0, 2000),
  };
};

const cleanLayout = (raw: unknown): SectionLayout | undefined => {
  if (!raw || typeof raw !== "object") {
    return;
  }
  const layout = raw as Partial<SectionLayout>;
  const d = DEFAULT_SECTION_LAYOUT;
  return {
    align: oneOf(SECTION_ALIGNS, layout.align, d.align),
    headingSize: oneOf(SECTION_SIZES, layout.headingSize, d.headingSize),
    height: numberIn(layout.height, 0, 100, 0),
    maxWidth: numberIn(layout.maxWidth, 16, 120, d.maxWidth),
    minHeight: numberIn(layout.minHeight, 0, 100, d.minHeight),
    padding: oneOf(SECTION_SPACINGS, layout.padding, d.padding),
    valign: oneOf(SECTION_VALIGNS, layout.valign, d.valign),
  };
};

/** A stored section's look, keeping only what is well formed. */
export const cleanSectionStyle = (
  item: Record<string, unknown>
): SectionStyle => {
  const fill = cleanFill(item.fill);
  const image = cleanImage(item.image);
  const layout = cleanLayout(item.layout);
  return {
    ...(fill ? { fill } : {}),
    ...(image ? { image } : {}),
    ...(layout ? { layout } : {}),
  };
};

/** The fill as a CSS background value. */
export const fillCss = (fill: SectionFill): string => {
  const [first = "transparent"] = fill.colors;
  if (fill.kind === "color" || fill.colors.length < 2) {
    return first;
  }
  const stops = fill.colors.join(", ");
  return fill.kind === "radial"
    ? `radial-gradient(circle at center, ${stops})`
    : `linear-gradient(${fill.angle}deg, ${stops})`;
};
