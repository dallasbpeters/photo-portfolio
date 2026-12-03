/**
 * Colors between the site builder and Sanity's color picker
 * (sanity-plugin-color-input). The builder keeps a color as CSS text: hex,
 * with or without alpha, or rgb()/rgba(). The picker keeps an object whose
 * `hex` is the color and `alpha` its opacity, beside readouts (rgba, hsl,
 * oklch) it computes itself.
 *
 * Shared by the browser and the server, so it uses no browser or Node globals.
 */

export interface SanityColor {
  _type?: string;
  alpha?: number;
  hex?: string;
  hsl?: string;
  oklch?: string;
  rgba?: string;
}

interface Rgba {
  a: number;
  b: number;
  g: number;
  r: number;
}

const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB =
  /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*(?:[,/]\s*([\d.]+)(%?)\s*)?\)$/i;

const channel = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
const round = (n: number) => Math.round(n * 1000) / 1000;

/** A hex or rgb()/rgba() color; null for anything else (var(), names…). */
export const parseCssColor = (text: string): Rgba | null => {
  const value = text.trim();
  const hex = HEX.exec(value)?.[1];
  if (hex) {
    const full =
      hex.length <= 4
        ? [...hex].map((c) => c + c).join("")
        : hex.padEnd(8, "f");
    const n = (i: number) => Number.parseInt(full.slice(i, i + 2), 16);
    return {
      a: round(full.length === 8 ? n(6) / 255 : 1),
      b: n(4),
      g: n(2),
      r: n(0),
    };
  }
  const m = RGB.exec(value);
  if (!m) {
    return null;
  }
  const alpha = m[4] === undefined ? 1 : Number(m[4]) / (m[5] ? 100 : 1);
  return {
    a: round(Math.max(0, Math.min(1, alpha))),
    b: channel(Number(m[3])),
    g: channel(Number(m[2])),
    r: channel(Number(m[1])),
  };
};

const hexOf = ({ b, g, r }: Rgba) =>
  `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;

const rgbaOf = ({ a, b, g, r }: Rgba) => `rgba(${r}, ${g}, ${b}, ${a})`;

/** A builder color as the picker's value; null when the picker can't hold it. */
export const toSanityColor = (text: string): SanityColor | null => {
  const color = parseCssColor(text);
  return color
    ? {
        _type: "color",
        hex: hexOf(color),
        rgba: rgbaOf(color),
        ...(color.a < 1 ? { alpha: color.a } : {}),
      }
    : null;
};

/** The picker's value as CSS: hex when opaque, rgba() when not. */
export const fromSanityColor = (value: SanityColor): string | null => {
  const base = value.hex ? parseCssColor(value.hex) : null;
  if (!base) {
    return null;
  }
  const a = typeof value.alpha === "number" ? round(value.alpha) : base.a;
  return a < 1 ? rgbaOf({ ...base, a }) : hexOf(base);
};

/** Two CSS colors that draw the same, however they are written. */
export const sameCssColor = (a: string, b: string): boolean => {
  const x = parseCssColor(a);
  const y = parseCssColor(b);
  return Boolean(x && y && rgbaOf(x) === rgbaOf(y));
};
