/**
 * Reading PowerPoint's XML: children by their local name (the prefixes vary
 * from file to file), and its colors, which are named in a theme and then
 * made lighter, darker or see-through where they are used.
 */

export const parseXml = (text: string): Document =>
  new DOMParser().parseFromString(text, "application/xml");

export const kids = (el: Element | null | undefined, name?: string) =>
  el ? [...el.children].filter((c) => !name || c.localName === name) : [];

export const kid = (el: Element | null | undefined, name: string) =>
  kids(el, name)[0] ?? null;

/** A descendant by the path of local names to it. */
export const at = (
  el: Element | null | undefined,
  ...path: string[]
): Element | null => {
  let here: Element | null = el ?? null;
  for (const name of path) {
    here = kid(here, name);
  }
  return here;
};

/** An attribute by its local name, whatever prefix the file gave it. */
export const attr = (
  el: Element | null | undefined,
  name: string
): string | null => {
  if (!el) {
    return null;
  }
  for (const one of el.attributes) {
    if (one.localName === name) {
      return one.value;
    }
  }
  return null;
};

export const num = (
  el: Element | null | undefined,
  name: string
): number | null => {
  const raw = attr(el, name);
  const value = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(value) ? value : null;
};

export const flag = (
  el: Element | null | undefined,
  name: string
): boolean | null => {
  const raw = attr(el, name);
  if (raw === null) {
    return null;
  }
  return raw === "1" || raw === "true";
};

export interface Theme {
  /** dk1, lt1, accent1…: each a `#rrggbb`. */
  colors: Record<string, string>;
  major: string | null;
  minor: string | null;
}

/** What a slide calls a theme color: bg1 is lt1, tx1 is dk1, and so on. */
export type ColorMap = Record<string, string>;

export const DEFAULT_MAP: ColorMap = {
  bg1: "lt1",
  bg2: "lt2",
  tx1: "dk1",
  tx2: "dk2",
};

const PRESETS: Record<string, string> = { black: "000000", white: "ffffff" };
const HEX6 = /^[\da-f]{6}$/i;
const PART = 100_000;

type Rgb = [number, number, number];

const rgbOf = (hex: string): Rgb => [
  Number.parseInt(hex.slice(0, 2), 16),
  Number.parseInt(hex.slice(2, 4), 16),
  Number.parseInt(hex.slice(4, 6), 16),
];

const two = (n: number) =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, "0");

/** Lightness scaled and shifted, each channel moved the same way. */
const lit = ([r, g, b]: Rgb, mod: number, off: number): Rgb => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const was = (max + min) / 2 / 255;
  const now = Math.min(1, Math.max(0, was * mod + off));
  if (was === 0) {
    return [now * 255, now * 255, now * 255];
  }
  // Toward black below the old lightness, toward white above it.
  return now <= was
    ? [(r * now) / was, (g * now) / was, (b * now) / was]
    : ([r, g, b].map((c) => c + ((255 - c) * (now - was)) / (1 - was)) as Rgb);
};

const baseOf = (color: Element, theme: Theme, map: ColorMap): string | null => {
  const val = attr(color, "val") ?? "";
  if (color.localName === "srgbClr") {
    return HEX6.test(val) ? val : null;
  }
  if (color.localName === "sysClr") {
    const last = attr(color, "lastClr") ?? "";
    return HEX6.test(last) ? last : null;
  }
  if (color.localName === "prstClr") {
    return PRESETS[val] ?? null;
  }
  if (color.localName === "schemeClr") {
    const named = theme.colors[map[val] ?? val];
    return named ? named.slice(1) : null;
  }
  return null;
};

/**
 * The color inside a fill (or any element that holds one): `#rrggbb`, or
 * `#rrggbbaa` when it shows through. Null when it names none we can read.
 */
export const colorIn = (
  holder: Element | null | undefined,
  theme: Theme,
  map: ColorMap
): string | null => {
  const color = kids(holder).find((c) => c.localName.endsWith("Clr"));
  if (!color) {
    return null;
  }
  const base = baseOf(color, theme, map);
  if (!base) {
    return null;
  }
  let rgb = rgbOf(base);
  let alpha = 1;
  const mod = num(kid(color, "lumMod"), "val");
  const off = num(kid(color, "lumOff"), "val");
  if (mod !== null || off !== null) {
    rgb = lit(rgb, (mod ?? PART) / PART, (off ?? 0) / PART);
  }
  for (const change of kids(color)) {
    const part = (num(change, "val") ?? PART) / PART;
    if (change.localName === "tint") {
      rgb = rgb.map((c) => c * part + 255 * (1 - part)) as Rgb;
    } else if (change.localName === "shade") {
      rgb = rgb.map((c) => c * part) as Rgb;
    } else if (change.localName === "alpha") {
      alpha = part;
    }
  }
  const hex = `#${rgb.map(two).join("")}`;
  return alpha < 1 ? `${hex}${two(alpha * 255)}` : hex;
};

/** A theme file's colors and its two faces. */
export const themeOf = (doc: Document | null): Theme => {
  const parts = at(doc?.documentElement, "themeElements");
  const colors: Record<string, string> = {};
  for (const one of kids(kid(parts, "clrScheme"))) {
    const [color] = kids(one);
    const hex =
      attr(color, "val") && color?.localName === "srgbClr"
        ? attr(color, "val")
        : attr(color, "lastClr");
    if (hex && HEX6.test(hex)) {
      colors[one.localName] = `#${hex.toLowerCase()}`;
    }
  }
  const face = (which: string) =>
    attr(at(parts, "fontScheme", which, "latin"), "typeface") || null;
  return { colors, major: face("majorFont"), minor: face("minorFont") };
};
