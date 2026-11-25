import type { Font } from "opentype.js";
import { hex, rgb } from "../generators/recolour";
import type { RenderContext, StudioParam, StudioValues } from "../types";

/**
 * What the layout tools (social posts, brand sheets) are built from: type set
 * as vector outlines in a box, a picture cropped into a box, plain blocks, and
 * the brand's colours sorted into the jobs a layout has for them.
 *
 * Everything is measured from the canvas, so one layout serves every size the
 * Studio offers: a square post, a story, a banner.
 */

export interface Roles {
  accent: string;
  ground: string;
  ink: string;
  /** The ink, quietened: captions, handles, rules. */
  muted: string;
}

const luminance = (colour: string): number => {
  const [r, g, b] = rgb(colour).map((n) => {
    const c = n / 255;
    return c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};

export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
};

const saturation = (colour: string): number => {
  const c = rgb(colour);
  return (Math.max(...c) - Math.min(...c)) / 255;
};

const mixed = (a: string, b: string, t: number): string => {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return hex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
};

/** A colour `rgb` can read: #rgb, #rrggbb or #rrggbbaa. */
const HEX_COLOUR = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const PAPER = "#f6f4ef";
const INK = "#0e1014";
/** Below this an accent is too faint against its ground to carry anything. */
const ACCENT_FLOOR = 2;

const accentOn = (ground: string, palette: string[], fallback: string) =>
  [...palette]
    .filter((c) => contrast(c, ground) >= ACCENT_FLOOR)
    .sort((a, b) => saturation(b) - saturation(a))[0] ?? fallback;

const withMuted = (r: Omit<Roles, "muted">): Roles => ({
  ...r,
  muted: mixed(r.ink, r.ground, 0.38),
});

/**
 * The palette sorted into ground, text and accent for a theme.
 *
 * A brand's first three colours, taken in order, so often put coral type on
 * a blue ground that "auto" has to mean reading the colours, not counting
 * them: the ground is chosen, the text is whatever reads hardest against it,
 * and the accent is the most colourful one that still shows.
 */
export const rolesFor = (palette: string[], theme: string): Roles => {
  const colours = palette.filter((c) => HEX_COLOUR.test(c));
  if (theme === "picked" && colours.length >= 2) {
    const [ground = PAPER, ink = INK, accent = ink] = colours;
    return withMuted({ accent, ground, ink });
  }
  const byLight = [...colours].sort((a, b) => luminance(b) - luminance(a));
  const [lightest] = byLight;
  const darkest = byLight.at(-1);
  const light = lightest && luminance(lightest) > 0.7 ? lightest : PAPER;
  const dark = darkest && luminance(darkest) < 0.06 ? darkest : INK;
  if (theme === "dark") {
    return withMuted({
      accent: accentOn(dark, colours, light),
      ground: dark,
      ink: light,
    });
  }
  if (theme === "brand") {
    const ground =
      [...colours].sort((a, b) => saturation(b) - saturation(a))[0] ?? dark;
    const ink =
      contrast(light, ground) >= contrast(dark, ground) ? light : dark;
    const rest = colours.filter((c) => c !== ground);
    return withMuted({ accent: accentOn(ground, rest, ink), ground, ink });
  }
  return withMuted({
    accent: accentOn(light, colours, dark),
    ground: light,
    ink: dark,
  });
};

/** The roles for a layout's settings: its theme, or the three colours picked. */
export const rolesOf = (palette: string[], v: StudioValues): Roles =>
  v.theme === "picked"
    ? rolesFor(
        [
          String(v.groundColour || PAPER),
          String(v.inkColour || INK),
          String(v.accentColour || INK),
        ],
        "picked"
      )
    : rolesFor(palette, String(v.theme || "light"));

const picked = (v: StudioValues) => v.theme === "picked";

/**
 * The colour settings every layout shares. Three plain pickers rather than a
 * "colors" list: a list replaces the palette the tool is handed, and the brand
 * sheets need the whole palette to show it.
 */
export const colourParams: StudioParam[] = [
  {
    default: "light",
    key: "theme",
    label: "Colours",
    options: [
      { label: "Light ground", value: "light" },
      { label: "Dark ground", value: "dark" },
      { label: "Brand colour ground", value: "brand" },
      { label: "Pick them", value: "picked" },
    ],
    type: "select",
  },
  {
    default: PAPER,
    key: "groundColour",
    label: "Ground",
    type: "color",
    when: picked,
  },
  {
    default: INK,
    key: "inkColour",
    label: "Text",
    type: "color",
    when: picked,
  },
  {
    default: "#c2410c",
    key: "accentColour",
    label: "Accent",
    type: "color",
    when: picked,
  },
];

/* ----------------------------------------------------------------- type */

const r1 = (n: number) => Math.round(n * 10) / 10;

export interface TextStyle {
  align?: "center" | "left" | "right";
  fill: string;
  /** Line spacing as a multiple of the size. */
  lead?: number;
  /** Tallest the block may be; the size comes down until it fits. */
  maxH?: number;
  maxLines?: number;
  size: number;
  /** Letter spacing in em, for small capitals. */
  track?: number;
  upper?: boolean;
  w: number;
  x: number;
  /** The top of the block (not a baseline). */
  y: number;
}

export interface SetText {
  /** How tall the block came out, so the next thing can sit under it. */
  h: number;
  size: number;
  svg: string;
}

const NONE: SetText = { h: 0, size: 0, svg: "" };
const SPACES = /\s+/;
/** Each step down when a block doesn't fit. */
const SHRINK = 0.92;
const SMALLEST = 6;
/** The least of its size a block is set at before it is left out. */
const GIVE_UP = 0.5;

/** Words broken into lines no wider than `width`, keeping given line breaks. */
export const wrapLines = (
  measure: (text: string) => number,
  text: string,
  width: number
): string[] => {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.trim().split(SPACES).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && measure(next) > width) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
  }
  return lines;
};

const metricsOf = (font: Font, size: number) => ({
  ascent: (font.ascender / font.unitsPerEm) * size,
  descent: (-font.descender / font.unitsPerEm) * size,
});

const setAt = (font: Font, text: string, s: TextStyle, size: number) => {
  const options = { letterSpacing: s.track ?? 0 };
  const measure = (t: string) => font.getAdvanceWidth(t, size, options);
  const lines = wrapLines(measure, s.upper ? text.toUpperCase() : text, s.w);
  const lead = size * (s.lead ?? 1.15);
  const { ascent, descent } = metricsOf(font, size);
  const h = (lines.length - 1) * lead + ascent + descent;
  return { ascent, h, lead, lines, measure, options };
};

/**
 * A run of text set into a box as outlines: wrapped to the width, brought
 * down in size until it fits the lines and height allowed. Nothing while the
 * face is still loading (the preview redraws when it lands).
 */
export const setText = (
  font: Font | null,
  text: string,
  style: TextStyle
): SetText => {
  if (!(font && text.trim())) {
    return NONE;
  }
  let { size } = style;
  let fit = setAt(font, text, style, size);
  const tooBig = () =>
    (style.maxLines !== undefined && fit.lines.length > style.maxLines) ||
    (style.maxH !== undefined && fit.h > style.maxH) ||
    fit.lines.some((l) => fit.measure(l) > style.w);
  while (tooBig() && size > SMALLEST) {
    size *= SHRINK;
    fit = setAt(font, text, style, size);
  }
  // Brought down past half its size, a line is no longer the thing the layout
  // meant (a caption becomes fine print): leave it out rather than squeeze it.
  if (tooBig() || size < style.size * GIVE_UP) {
    return NONE;
  }
  const d = fit.lines
    .map((line, i) => {
      const w = fit.measure(line);
      let { x } = style;
      if (style.align === "center") {
        x = style.x + (style.w - w) / 2;
      } else if (style.align === "right") {
        x = style.x + style.w - w;
      }
      const y = style.y + fit.ascent + i * fit.lead;
      return font.getPath(line, x, y, size, fit.options).toPathData(1);
    })
    .join("");
  return {
    h: fit.h,
    size,
    svg: d ? `<path d="${d}" fill="${style.fill}"/>` : "",
  };
};

/* --------------------------------------------------------------- shapes */

export const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  radius = 0
): string =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}"${radius ? ` rx="${r1(radius)}"` : ""} fill="${fill}"/>`;

export const circle = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}"/>`;

/** A five-point star centred on (x, y). */
export const star = (x: number, y: number, r: number, fill: string) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${r1(x + Math.cos(a) * rr)},${r1(y + Math.sin(a) * rr)}`);
  }
  return `<polygon points="${pts.join(" ")}" fill="${fill}"/>`;
};

/* -------------------------------------------------------------- picture */

type Picture = NonNullable<RenderContext["image"]>;
export type Fit = "contain" | "cover";
const crops = new WeakMap<Picture, Map<string, string>>();

/**
 * The picture cover-cropped to w×h (or, `contain`, fitted whole inside it
 * with its transparency kept: a logo), as a data URL kept per size.
 */
const cropped = (
  image: Picture,
  w: number,
  h: number,
  fit: Fit = "cover"
): string | null => {
  const width = Math.max(1, Math.round(w));
  const height = Math.max(1, Math.round(h));
  const key = `${width}x${height}${fit}`;
  const kept = crops.get(image) ?? new Map<string, string>();
  crops.set(image, kept);
  const had = kept.get(key);
  if (had) {
    return had;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  if (!g) {
    return null;
  }
  const iw =
    image instanceof HTMLImageElement ? image.naturalWidth : image.width;
  const ih =
    image instanceof HTMLImageElement ? image.naturalHeight : image.height;
  const scale =
    fit === "contain"
      ? Math.min(width / iw, height / ih)
      : Math.max(width / iw, height / ih);
  g.drawImage(
    image,
    (width - iw * scale) / 2,
    (height - ih * scale) / 2,
    iw * scale,
    ih * scale
  );
  const url =
    fit === "contain"
      ? canvas.toDataURL("image/png")
      : canvas.toDataURL("image/jpeg", 0.92);
  kept.set(key, url);
  return url;
};

/** An id from where a box is, so the same settings draw the same SVG. */
const idOf = (
  kind: string,
  box: { h: number; w: number; x: number; y: number }
) => `layout-${kind}-${[box.x, box.y, box.w, box.h].map(Math.round).join("-")}`;

/**
 * The picture filling a box, or, with none chosen, the box in a quiet tint
 * so the layout still reads as a layout with a place for one.
 */
export const photo = (
  image: Picture | null,
  box: { h: number; w: number; x: number; y: number },
  empty: string,
  shape: "circle" | "rect" = "rect",
  radius = 0,
  fit: Fit = "cover"
): string => {
  const url = image ? cropped(image, box.w, box.h, fit) : null;
  if (!url) {
    return shape === "circle"
      ? circle(box.x + box.w / 2, box.y + box.h / 2, box.w / 2, empty)
      : rect(box.x, box.y, box.w, box.h, empty, radius);
  }
  const img = `<image x="${r1(box.x)}" y="${r1(box.y)}" width="${r1(box.w)}" height="${r1(box.h)}" preserveAspectRatio="none" href="${url}"/>`;
  if ((shape === "rect" && !radius) || fit === "contain") {
    return img;
  }
  const id = idOf(`clip-${shape}`, box);
  const clip =
    shape === "circle"
      ? circle(box.x + box.w / 2, box.y + box.h / 2, box.w / 2, "#000")
      : rect(box.x, box.y, box.w, box.h, "#000", radius);
  return `<defs><clipPath id="${id}">${clip}</clipPath></defs><g clip-path="url(#${id})">${img}</g>`;
};

/** A dark wash up from the bottom of a box, so white type reads on a photo. */
export const scrim = (
  box: { h: number; w: number; x: number; y: number },
  colour: string
): string => {
  const id = idOf("scrim", box);
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${colour}" stop-opacity="0"/><stop offset="1" stop-color="${colour}" stop-opacity="0.82"/></linearGradient></defs>${rect(box.x, box.y, box.w, box.h, `url(#${id})`)}`;
};

/** A text setting, trimmed, or its default when cleared. */
export const said = (v: StudioValues, key: string): string =>
  String(v[key] ?? "").trim();
