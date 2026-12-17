import { hex, rgb } from "../generators/recolor";
import type { StudioValues } from "../types";
import { circle, rect } from "./layoutKit";
import { type NamedRoles, rolesOf } from "./layoutRoles";

/**
 * Shapes drawn behind a layout, in its accent: one setting that turns the
 * same words and type into a different-looking post. Each sits under the
 * content and keeps clear of the middle, so it decorates without competing.
 */

export interface DecorBox {
  accent: string;
  /** Where a repeated pattern (dots, grid) is drawn; the page without it. */
  area?: { h: number; w: number; x: number; y: number };
  /** The corner a circle, arc or corner sits in. */
  corner?: Corner;
  /** How close the repeated marks sit (dots, grid, stripes): 1 as drawn. */
  density?: number;
  ground: string;
  H: number;
  ink: string;
  /** The repeated marks' own color (dots, grid, stripes), over the tint. */
  line?: string;
  m: number;
  /** The edge a side bar runs along. */
  side?: Side;
  u: number;
  W: number;
  /** How thick lines and marks are drawn: 1 as drawn. */
  weight?: number;
}

const tint = (a: string, b: string, t: number) => {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return hex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Most marks a dot pattern draws: past it the dots are spaced out to fit,
 * so a very fine grid on a large page stays a file that opens.
 */
const MOST_DOTS = 60_000;

/** The tint each repeated pattern is drawn in when no color is picked. */
export const patternTint = (
  kind: unknown,
  { accent, ground, ink }: { accent: string; ground: string; ink: string }
): string => {
  if (kind === "stripes") {
    return tint(accent, ground, 0.5);
  }
  return tint(ink, ground, kind === "grid" ? 0.86 : 0.82);
};

type Corner = "bl" | "br" | "tl" | "tr";
type Side = "bottom" | "left" | "right" | "top";

/** A corner's point on the page. */
const cornerAt = (corner: Corner, W: number, H: number) => ({
  x: corner.endsWith("r") ? W : 0,
  y: corner.startsWith("b") ? H : 0,
});

/** The area a repeated pattern fills: the whole page unless set smaller. */
const areaOf = (d: DecorBox) => d.area ?? { h: d.H, w: d.W, x: 0, y: 0 };

const DECOR: Record<string, (d: DecorBox) => string> = {
  arc: ({ accent, corner = "br", H, u, W, weight = 1 }) => {
    const at = cornerAt(corner, W, H);
    return `<circle cx="${r1(at.x)}" cy="${r1(at.y)}" r="${r1(Math.min(W, H) * 0.42)}" fill="none" stroke="${accent}" stroke-width="${r1(u * 2.4 * weight)}"/>`;
  },
  bar: ({ accent, H, side = "left", u, W, weight = 1 }) => {
    const t = u * 2.4 * weight;
    if (side === "right") {
      return rect(W - t, 0, t, H, accent);
    }
    if (side === "top") {
      return rect(0, 0, W, t, accent);
    }
    if (side === "bottom") {
      return rect(0, H - t, W, t, accent);
    }
    return rect(0, 0, t, H, accent);
  },
  blob: ({ accent, corner = "tr", ground, H, W }) => {
    const x = corner.endsWith("r") ? W * 0.92 : W * 0.08;
    const y = corner.startsWith("b") ? H * 0.88 : H * 0.12;
    return circle(x, y, Math.min(W, H) * 0.34, tint(accent, ground, 0.55));
  },
  corner: ({ accent, corner = "br", H, W }) => {
    const s = Math.min(W, H) * 0.22;
    const at = cornerAt(corner, W, H);
    const dx = at.x === 0 ? s : -s;
    const dy = at.y === 0 ? s : -s;
    return `<polygon points="${r1(at.x)},${r1(at.y + dy)} ${r1(at.x)},${r1(at.y)} ${r1(at.x + dx)},${r1(at.y)}" fill="${accent}"/>`;
  },
  dots: (d) => {
    const { density = 1, u, weight = 1 } = d;
    const area = areaOf(d);
    const step = Math.max(
      (u * 4.4) / density,
      Math.sqrt((area.w * area.h) / MOST_DOTS)
    );
    const out: string[] = [];
    const color = d.line ?? patternTint("dots", d);
    for (let y = area.y + step / 2; y < area.y + area.h; y += step) {
      for (let x = area.x + step / 2; x < area.x + area.w; x += step) {
        out.push(`M${r1(x)} ${r1(y)}h0.01`);
      }
    }
    return `<path d="${out.join("")}" stroke="${color}" stroke-width="${r1(u * 0.7 * weight)}" stroke-linecap="round"/>`;
  },
  frame: ({ accent, H, m, u, W, weight = 1 }) =>
    `<rect x="${r1(m * 0.5)}" y="${r1(m * 0.5)}" width="${r1(W - m)}" height="${r1(H - m)}" fill="none" stroke="${accent}" stroke-width="${r1(u * 0.5 * weight)}"/>`,
  grid: (d) => {
    const { density = 1, u, weight = 1 } = d;
    const area = areaOf(d);
    const step = Math.min(d.W, d.H) / (8 * density);
    const color = d.line ?? patternTint("grid", d);
    const lines: string[] = [];
    for (let x = area.x + step; x < area.x + area.w; x += step) {
      lines.push(`M${r1(x)} ${r1(area.y)}V${r1(area.y + area.h)}`);
    }
    for (let y = area.y + step; y < area.y + area.h; y += step) {
      lines.push(`M${r1(area.x)} ${r1(y)}H${r1(area.x + area.w)}`);
    }
    return `<path d="${lines.join("")}" stroke="${color}" stroke-width="${r1(Math.max(1, u * 0.15 * weight))}" fill="none"/>`;
  },
  stripes: (d) => {
    const { density = 1, H, u, W, weight = 1 } = d;
    const color = d.line ?? patternTint("stripes", d);
    const w = u * 1.6 * weight;
    const band = Math.min(W, H) * 0.3;
    const out: string[] = [];
    const count = Math.max(1, Math.round(6 * density));
    for (let i = 0; i < count; i += 1) {
      const x = W - band + i * w * 2.2;
      out.push(
        `<polygon points="${r1(x)},0 ${r1(x + w)},0 ${r1(x + w - band)},${r1(band)} ${r1(x - band)},${r1(band)}" fill="${color}"/>`
      );
    }
    return out.join("");
  },
};

export const DECOR_OPTIONS = [
  { label: "None", value: "none" },
  { label: "Dot grid", value: "dots" },
  { label: "Line grid", value: "grid" },
  { label: "Frame", value: "frame" },
  { label: "Corner", value: "corner" },
  { label: "Circle", value: "blob" },
  { label: "Arc", value: "arc" },
  { label: "Stripes", value: "stripes" },
  { label: "Side bar", value: "bar" },
];

export const decor = (kind: unknown, d: DecorBox): string =>
  DECOR[String(kind)]?.(d) ?? "";

const CORNERS = new Set(["bl", "br", "tl", "tr"]);
const SIDES = new Set(["bottom", "left", "right", "top"]);

/**
 * The area a pattern fills: a width and height (% of the page) placed at one
 * of nine points; the whole page at the start.
 */
const areaFrom = (v: Record<string, unknown>, W: number, H: number) => {
  const w = (W * Math.min(100, Math.max(5, num(v.decorAreaW, 100)))) / 100;
  const h = (H * Math.min(100, Math.max(5, num(v.decorAreaH, 100)))) / 100;
  const place = String(v.decorPlace || "center");
  let x = (W - w) / 2;
  if (place.includes("left")) {
    x = 0;
  } else if (place.includes("right")) {
    x = W - w;
  }
  let y = (H - h) / 2;
  if (place.startsWith("top")) {
    y = 0;
  } else if (place.startsWith("bottom")) {
    y = H - h;
  }
  return { h, w, x, y };
};

const HEX6 = /^#[\da-f]{6}$/i;

/** Settings that repeat their marks, so a density means something. */
const REPEATED = new Set(["dots", "grid", "stripes"]);

const num = (value: unknown, start: number): number => {
  const n = Number(value);
  return value === "" || value === null || !Number.isFinite(n) ? start : n;
};

/**
 * The decoration as the Decoration settings place it: sized and turned about
 * the page's centre, moved, flipped and faded. Each setting at its start
 * leaves the decoration exactly as the layout draws it.
 */
export const decorLayer = (
  v: Record<string, unknown>,
  d: Omit<DecorBox, "density">
): string => {
  if (!v.decor || v.decor === "none") {
    return "";
  }
  const drawn = decor(v.decor, {
    ...d,
    area: areaFrom(v, d.W, d.H),
    corner: CORNERS.has(String(v.decorCorner))
      ? (String(v.decorCorner) as Corner)
      : undefined,
    density: Math.max(0.1, num(v.decorDensity, 100) / 100),
    line:
      typeof v.decorLineColor === "string" && HEX6.test(v.decorLineColor)
        ? v.decorLineColor
        : undefined,
    side: SIDES.has(String(v.decorSide))
      ? (String(v.decorSide) as Side)
      : undefined,
    weight: Math.max(0.05, num(v.decorWeight, 100) / 100),
  });
  if (!drawn) {
    return "";
  }
  const size = Math.max(0.05, num(v.decorSize, 100) / 100);
  const flip = String(v.decorFlip ?? "");
  const sx = (flip === "x" || flip === "both" ? -1 : 1) * size;
  const sy = (flip === "y" || flip === "both" ? -1 : 1) * size;
  const dx = (num(v.decorX, 0) / 100) * d.W;
  const dy = (num(v.decorY, 0) / 100) * d.H;
  const turn = num(v.decorRotate, 0);
  const opacity = Math.min(1, Math.max(0, num(v.decorOpacity, 100) / 100));
  const cx = d.W / 2;
  const cy = d.H / 2;
  const transform = `translate(${r1(cx + dx)} ${r1(cy + dy)}) rotate(${r1(turn)}) scale(${sx} ${sy}) translate(${r1(-cx)} ${r1(-cy)})`;
  return `<g transform="${transform}" opacity="${opacity}">${drawn}</g>`;
};

/** The Decoration section: which decoration, and where and how it sits. */
export const DECOR_SECTION = {
  blurb:
    "A shape behind the layout, in the Decoration color: its size, place, turn, flip, opacity and, for dots, grid and stripes, how close they sit.",
  id: "decor",
  open: true,
  title: "Decoration",
};

const shown = (v: Record<string, unknown>) =>
  Boolean(v.decor) && v.decor !== "none";

const slider = (
  key: string,
  title: string,
  min: number,
  max: number,
  start: number,
  when = shown
) => ({
  default: start,
  key,
  label: title,
  max,
  min,
  section: "decor",
  type: "range" as const,
  when,
});

const is =
  (...kinds: string[]) =>
  (v: Record<string, unknown>) =>
    kinds.includes(String(v.decor));

const PLACES = [
  ["top-left", "Top left"],
  ["top", "Top"],
  ["top-right", "Top right"],
  ["left", "Left"],
  ["", "Middle"],
  ["right", "Right"],
  ["bottom-left", "Bottom left"],
  ["bottom", "Bottom"],
  ["bottom-right", "Bottom right"],
].map(([value, label]) => ({ label: label ?? "", value: value ?? "" }));

const select = (
  key: string,
  title: string,
  options: { label: string; value: string }[],
  when: (v: Record<string, unknown>) => boolean
) => ({
  default: "",
  key,
  label: title,
  options,
  section: "decor",
  type: "select" as const,
  when,
});

export const DECOR_PARAMS = [
  select(
    "decorCorner",
    "Corner",
    [
      { label: "The layout's own", value: "" },
      { label: "Top left", value: "tl" },
      { label: "Top right", value: "tr" },
      { label: "Bottom left", value: "bl" },
      { label: "Bottom right", value: "br" },
    ],
    is("blob", "arc", "corner")
  ),
  select(
    "decorSide",
    "Side",
    [
      { label: "Left", value: "" },
      { label: "Right", value: "right" },
      { label: "Top", value: "top" },
      { label: "Bottom", value: "bottom" },
    ],
    is("bar")
  ),
  slider("decorAreaW", "Pattern width (%)", 5, 100, 100, is("dots", "grid")),
  slider("decorAreaH", "Pattern height (%)", 5, 100, 100, is("dots", "grid")),
  select("decorPlace", "Pattern placement", PLACES, is("dots", "grid")),
  slider(
    "decorWeight",
    "Thickness (%)",
    10,
    2000,
    100,
    is("arc", "bar", "dots", "frame", "grid", "stripes")
  ),
  slider("decorSize", "Size (%)", 10, 1000, 100),
  slider("decorX", "Move across (%)", -100, 100, 0),
  slider("decorY", "Move up and down (%)", -100, 100, 0),
  slider("decorRotate", "Rotate (°)", -180, 180, 0),
  {
    default: "",
    key: "decorFlip",
    label: "Flip",
    options: [
      { label: "None", value: "" },
      { label: "Left to right", value: "x" },
      { label: "Top to bottom", value: "y" },
      { label: "Both", value: "both" },
    ],
    section: "decor",
    type: "select" as const,
    when: shown,
  },
  slider("decorOpacity", "Opacity (%)", 0, 100, 100),
  slider("decorDensity", "Density (%)", 10, 2000, 100, (v) =>
    REPEATED.has(String(v.decor))
  ),
  {
    auto: (v: StudioValues, palette: string[], brand?: NamedRoles | null) => {
      const r = rolesOf(palette, v, brand);
      return patternTint(v.decor, {
        accent: r.decor ?? r.accent,
        ground: r.ground,
        ink: r.ink,
      });
    },
    default: "",
    key: "decorLineColor",
    label: "Line and dot color",
    section: "decor",
    type: "color" as const,
    when: (v: Record<string, unknown>) => REPEATED.has(String(v.decor)),
  },
];
