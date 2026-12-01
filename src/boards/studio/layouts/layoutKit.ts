import type { Font } from "opentype.js";
import type { RenderContext, StudioParam, StudioValues } from "../types";
import { clipLines } from "./clipLines";
import { contrast, luminance, mixed, saturation } from "./colorMath";
import { controlledStyle, controlsOf, spacedHeight } from "./fontControls";
import { dressOf, pickedCorners } from "./pictureStyle";
import { note, quietly, raw } from "./tape";

/**
 * What the layout tools (social posts, brand sheets) are built from: type set
 * as vector outlines in a box, a picture cropped into a box, plain blocks, and
 * the brand's colors sorted into the jobs a layout has for them.
 *
 * Everything is measured from the canvas, so one layout serves every size the
 * Studio offers: a square post, a story, a banner.
 */

export interface Roles {
  accent: string;
  /** A color picked for one part, over the role it would take. */
  button?: string;
  buttonInk?: string;
  decor?: string;
  ground: string;
  head?: string;
  ink: string;
  kicker?: string;
  /** The ink, quietened: captions, handles, rules. */
  muted: string;
  text?: string;
}

/** A color `rgb` can read: #rgb, #rrggbb or #rrggbbaa. */
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const PAPER = "#f6f4ef";
const SCRIM_ID_UNSAFE = /[^\da-z]/gi; // scrim ids carry their color
const INK = "#0e1014";
/** The colors a kit names for a job (brandCopy.ts): they beat any guess. */
export interface NamedRoles {
  accent?: string | null;
  background?: string | null;
  ink?: string | null;
}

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
 * A brand's first three colors, taken in order, so often put coral type on
 * a blue ground that "auto" has to mean reading the colors, not counting
 * them: the ground is chosen, the text is whatever reads hardest against it,
 * and the accent is the most colorful one that still shows.
 */
export const rolesFor = (
  palette: string[],
  theme: string,
  named?: NamedRoles | null
): Roles => {
  const colors = palette.filter((c) => HEX_COLOR.test(c));
  if (theme === "picked" && colors.length >= 2) {
    const [ground = PAPER, ink = INK, accent = ink] = colors;
    return withMuted({ accent, ground, ink });
  }
  const byLight = [...colors].sort((a, b) => luminance(b) - luminance(a));
  const [lightest] = byLight;
  const darkest = byLight.at(-1);
  // The kit's own Background and Ink come first, so a page sits on the
  // brand's paper, not merely its lightest color.
  const ownLight =
    named?.background &&
    HEX_COLOR.test(named.background) &&
    luminance(named.background) > 0.5
      ? named.background
      : undefined;
  const ownDark =
    named?.ink && HEX_COLOR.test(named.ink) && luminance(named.ink) < 0.15
      ? named.ink
      : undefined;
  const light =
    ownLight ?? (lightest && luminance(lightest) > 0.7 ? lightest : PAPER);
  const dark =
    ownDark ?? (darkest && luminance(darkest) < 0.06 ? darkest : INK);
  if (theme === "dark") {
    return withMuted({
      accent: accentOn(dark, colors, light),
      ground: dark,
      ink: light,
    });
  }
  if (theme === "brand") {
    const ground =
      [...colors].sort((a, b) => saturation(b) - saturation(a))[0] ?? dark;
    const ink =
      contrast(light, ground) >= contrast(dark, ground) ? light : dark;
    const rest = colors.filter((c) => c !== ground);
    return withMuted({ accent: accentOn(ground, rest, ink), ground, ink });
  }
  return withMuted({
    accent: accentOn(light, colors, dark),
    ground: light,
    ink: dark,
  });
};

/**
 * The theme's roles, before any part's own color is put over them. The
 * brand's named accent (its kit says which color is the accent) is the
 * accent wherever it shows on the ground; only then is one guessed.
 */
const themeRoles = (
  palette: string[],
  v: StudioValues,
  brand?: NamedRoles | null
): Roles => {
  const brandAccent = brand?.accent;
  if (v.theme === "picked") {
    return rolesFor(
      [
        String(v.groundColor || PAPER),
        String(v.inkColor || INK),
        String(v.accentColor || INK),
      ],
      "picked"
    );
  }
  const roles = rolesFor(palette, String(v.theme || "light"), brand);
  const named =
    brandAccent &&
    HEX_COLOR.test(brandAccent) &&
    brandAccent.toLowerCase() !== roles.ground.toLowerCase() &&
    contrast(brandAccent, roles.ground) >= ACCENT_FLOOR;
  return named ? { ...roles, accent: brandAccent } : roles;
};

/** Each part's own color setting, and the role it starts from. */
export const PART_COLORS = [
  { key: "bgColor", label: "Background", role: "ground" },
  { key: "headColor", label: "Headline", role: "head" },
  { key: "kickerColor", label: "Small line", role: "kicker" },
  { key: "bodyColor", label: "Body text", role: "text" },
  { key: "buttonColor", label: "Button", role: "button" },
  { key: "buttonInkColor", label: "Button text", role: "buttonInk" },
  { key: "decorColor", label: "Decoration and quote marks", role: "decor" },
] as const;

const HEX = /^#[\da-f]{6}(?:[\da-f]{2})?$/i;

/** The roles for a layout: its theme, with any part's own color put over. */
/** Contrast for body type to read (WCAG AA). */
const READABLE = 4.5;

export const rolesOf = (
  palette: string[],
  v: StudioValues,
  brand?: NamedRoles | null
): Roles => {
  const roles = themeRoles(palette, v, brand);
  const own = (key: string) => {
    const value = v[key];
    return typeof value === "string" && HEX.test(value) ? value : undefined;
  };
  const ground = own("bgColor") ?? roles.ground;
  // A Background picked against the theme (black on a light theme) would
  // leave its ink unreadable: the ink becomes whichever reads on it.
  const ink =
    contrast(roles.ink, ground) >= READABLE
      ? roles.ink
      : [roles.ink, roles.ground, "#ffffff", "#0b0b0b"].reduce((a, b) =>
          contrast(b, ground) > contrast(a, ground) ? b : a
        );
  const parts: Partial<Roles> = {};
  for (const { key, role } of PART_COLORS) {
    const value = own(key);
    if (value && role !== "ground") {
      parts[role] = value;
    }
  }
  return {
    ...roles,
    ...parts,
    ground,
    ink,
    // The quiet ink is mixed toward whatever the ground now is.
    muted: mixed(ink, ground, 0.38),
  };
};

/** What a part is drawn in when it has no color of its own (shown in its well). */
const autoColor =
  (role: string) =>
  (v: StudioValues, palette: string[], brand?: NamedRoles | null) => {
    // What each part is drawn in now, the picked Background taken in.
    const r = rolesOf(palette, v, brand);
    const auto: Record<string, string> = {
      button: r.accent,
      buttonInk: r.ground,
      decor: r.accent,
      ground: r.ground,
      head: r.ink,
      kicker: r.accent,
      text: r.muted,
    };
    return auto[role] ?? r.ink;
  };

const picked = (v: StudioValues) => v.theme === "picked";

/**
 * The color settings every layout shares. Three plain pickers rather than a
 * "colors" list: a list replaces the palette the tool is handed, and the brand
 * sheets need the whole palette to show it.
 */
export const colorParams: StudioParam[] = [
  {
    default: "light",
    key: "theme",
    label: "Colors",
    options: [
      { label: "Light ground", value: "light" },
      { label: "Dark ground", value: "dark" },
      { label: "Brand color ground", value: "brand" },
    ],
    type: "select",
  },
  // Then any part in a color of its own; Auto puts it back on the theme's.
  ...PART_COLORS.map(
    ({ key, label, role }): StudioParam => ({
      auto: autoColor(role),
      default: "",
      key,
      label,
      type: "color",
    })
  ),
  {
    default: PAPER,
    key: "groundColor",
    label: "Ground",
    type: "color",
    when: picked,
  },
  {
    default: INK,
    key: "inkColor",
    label: "Text",
    type: "color",
    when: picked,
  },
  {
    default: "#c2410c",
    key: "accentColor",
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
  /**
   * Never left out: a headline. It comes down to a quarter of its size to
   * fit, and past that is set at that size anyway rather than vanish.
   */
  keep?: boolean;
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

const trackOf = (font: Font, s: TextStyle): number =>
  (s.track ?? 0) + (controlsOf(font).track ?? 0);
const SPACES = /\s+/;
/** Each step down when a block doesn't fit. */
const SHRINK = 0.92;
const SMALLEST = 6;
/** The least of its size a block is set at before it is left out. */
const GIVE_UP = 0.5;
/** The least of its size a kept block (a headline) is brought down to. */
const KEEP_FLOOR = 0.25;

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
  const options = { letterSpacing: trackOf(font, s) };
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
  asked: TextStyle
): SetText => {
  if (!(font && text.trim())) {
    return NONE;
  }
  const style = controlledStyle(font, asked);
  let { size } = style;
  let fit = setAt(font, text, style, size);
  const tooBig = () =>
    (style.maxLines !== undefined && fit.lines.length > style.maxLines) ||
    (style.maxH !== undefined && fit.h > style.maxH) ||
    fit.lines.some((l) => fit.measure(l) > style.w);
  // An exact size from the Layout section is kept, not fitted.
  const floor = style.exact
    ? size
    : Math.max(SMALLEST, style.size * (style.keep ? KEEP_FLOOR : GIVE_UP));
  while (tooBig() && size > floor) {
    size = Math.max(floor, size * SHRINK);
    fit = setAt(font, text, style, size);
    if (size === floor) {
      break;
    }
  }
  // A caption comes down to half its size, no further (past that it is
  // fine print). Still too long there, it is cut to the lines that fit,
  // ending in an ellipsis. A headline is kept whole, at its floor if need be.
  let shown = text;
  if (!style.keep && tooBig()) {
    const lines = clipLines(fit.lines, fit.measure, {
      lead: fit.lead,
      lineH: fit.h - (fit.lines.length - 1) * fit.lead,
      maxH: style.maxH,
      maxLines: style.maxLines,
      w: style.w,
    });
    if (lines.length === 0) {
      return NONE;
    }
    fit = {
      ...fit,
      h: fit.h - (fit.lines.length - lines.length) * fit.lead,
      lines,
    };
    shown = lines.join(" ");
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
  const mark = d
    ? note({
        align: style.align ?? "left",
        fill: style.fill,
        font,
        h: fit.h,
        kind: "text",
        lead: style.lead ?? 1.15,
        size,
        text: style.upper ? shown.toUpperCase() : shown,
        track: trackOf(font, style),
        upper: Boolean(style.upper),
        w: style.w,
        x: style.x,
        y: style.y,
      })
    : "";
  return {
    h: spacedHeight(font, fit.h),
    size,
    svg: d ? `${mark}<path d="${d}" fill="${style.fill}"/>` : "",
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
  `${note({ fill, h, kind: "rect", radius, w, x, y })}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}"${radius ? ` rx="${r1(radius)}"` : ""} fill="${fill}"/>`;

export const circle = (x: number, y: number, r: number, fill: string) =>
  `${note({ fill, kind: "circle", r, x, y })}<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}"/>`;

/** A five-point star centred on (x, y). */
export const star = (x: number, y: number, r: number, fill: string) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${r1(x + Math.cos(a) * rr)},${r1(y + Math.sin(a) * rr)}`);
  }
  return `${note({ fill, kind: "star", r, x, y })}<polygon points="${pts.join(" ")}" fill="${fill}"/>`;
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
  round: "circle" | "rect" = "rect",
  radius = 0,
  fit: Fit = "cover",
  /** Which picture (LayoutKit.photos), for the frame it becomes. */
  slot = 0,
  /** A picture of the layout's own (a template's): its address. */
  url?: string
): string => {
  // Corners picked in the Style section square a round photo off too.
  const shape =
    round === "circle" && pickedCorners(fit) !== null ? "rect" : round;
  const dress = dressOf(box, shape, radius, fit, empty);
  const mark = note({
    ...dress.marks,
    ...(slot === 0 ? {} : { slot }),
    ...(url ? { url } : {}),
    empty,
    fit,
    kind: "photo",
    shape,
    ...box,
  });
  const corners = dress.marks.radius;
  return (
    mark +
    quietly(
      () => drawPhoto(image, box, empty, shape, corners, fit) + dress.edge
    )
  );
};

const drawPhoto = (
  image: Picture | null,
  box: { h: number; w: number; x: number; y: number },
  empty: string,
  shape: "circle" | "rect",
  radius: number,
  fit: Fit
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
  color: string
): string => {
  const id = idOf(`scrim-${color.replace(SCRIM_ID_UNSAFE, "")}`, box);
  return raw(
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset="1" stop-color="${color}" stop-opacity="0.82"/></linearGradient></defs>${quietly(() => rect(box.x, box.y, box.w, box.h, `url(#${id})`))}`
  );
};

/** A text setting, trimmed, or its default when cleared. */
export const said = (v: StudioValues, key: string): string => {
  const value: unknown = v[key];
  return typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
    ? String(value).trim()
    : "";
};
