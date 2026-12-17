/**
 * A brand kit's icon set: the icons themselves, as small line drawings on a
 * square grid, with the rules for using them. The guide shows every icon and
 * copies its SVG on click; DESIGN.md lists them. Optional: a kit without one
 * shows no Icons section.
 *
 * Each icon is a few SVG shapes. Parts listed in `accent` are drawn in the
 * accent color and the rest in the main color, so one detail can carry the
 * meaning (the colored part of a document is its text).
 */

export type KitIconTag =
  | "circle"
  | "ellipse"
  | "line"
  | "path"
  | "polygon"
  | "polyline"
  | "rect";

export interface KitIconPart {
  attrs: Record<string, string>;
  /** Filled in its color rather than stroked, for a dot. */
  filled?: boolean;
  tag: KitIconTag;
}

export interface KitIcon {
  /** Indexes into `parts` drawn in the accent color. */
  accent: number[];
  /** The accent this icon shows in the guide, as #rrggbb, or none. */
  color?: string;
  /** Which group the guide lists it under, such as "Actions". */
  group: string;
  /** The name a component takes, such as "arrow-right". */
  name: string;
  parts: KitIconPart[];
  /** What it stands for, such as "Literature search". */
  use?: string;
}

export interface KitIconSet {
  cap: "butt" | "round" | "square";
  /** The grid the icons are drawn on, as the viewBox's side. */
  grid: number;
  icons: KitIcon[];
  join: "bevel" | "miter" | "round";
  /** What the set is called, such as "Square-cut line". */
  label: string;
  /** How to use the icons and why they look as they do. */
  rules: string;
  /** Line weight on the grid. */
  stroke: number;
}

const TAGS = new Set<string>([
  "circle",
  "ellipse",
  "line",
  "path",
  "polygon",
  "polyline",
  "rect",
]);
const ATTRS = new Set([
  "cx",
  "cy",
  "d",
  "height",
  "points",
  "r",
  "rx",
  "ry",
  "width",
  "x",
  "x1",
  "x2",
  "y",
  "y1",
  "y2",
]);
/** Numbers and path commands only: nothing that could carry a url or script. */
const GEOMETRY = /^[\d\s.,eE+\-MmLlHhVvCcSsQqTtAaZz]*$/;
const NAME = /^[a-z\d][a-z\d-]{0,47}$/;
const HEX = /^#[\da-f]{6}$/i;
const MAX_ICONS = 200;
const MAX_PARTS = 24;
const MAX_GEOMETRY = 4000;
const MAX_RULES = 4000;
const MAX_LABEL = 80;

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const pick = <T extends string>(value: unknown, allowed: T[], fallback: T) =>
  allowed.includes(value as T) ? (value as T) : fallback;

const cleanPart = (value: unknown): KitIconPart | null => {
  const e = (value ?? {}) as Record<string, unknown>;
  if (typeof e.tag !== "string" || !TAGS.has(e.tag)) {
    return null;
  }
  const attrs: Record<string, string> = {};
  for (const [k, v] of Object.entries(
    (e.attrs ?? {}) as Record<string, unknown>
  )) {
    const s = typeof v === "number" ? String(v) : v;
    if (
      ATTRS.has(k) &&
      typeof s === "string" &&
      s.length <= MAX_GEOMETRY &&
      GEOMETRY.test(s)
    ) {
      attrs[k] = s;
    }
  }
  if (Object.keys(attrs).length === 0) {
    return null;
  }
  return {
    attrs,
    ...(e.filled === true ? { filled: true } : {}),
    tag: e.tag as KitIconTag,
  };
};

const cleanIcon = (value: unknown): KitIcon | null => {
  const e = (value ?? {}) as Record<string, unknown>;
  const name = text(e.name, 48).toLowerCase();
  if (!NAME.test(name)) {
    return null;
  }
  const parts = (Array.isArray(e.parts) ? e.parts : [])
    .map(cleanPart)
    .filter((p): p is KitIconPart => p !== null)
    .slice(0, MAX_PARTS);
  if (parts.length === 0) {
    return null;
  }
  const accent = [
    ...new Set(
      (Array.isArray(e.accent) ? e.accent : []).filter(
        (i): i is number =>
          Number.isInteger(i) &&
          (i as number) >= 0 &&
          (i as number) < parts.length
      )
    ),
  ];
  const use = text(e.use, MAX_LABEL);
  return {
    accent,
    ...(typeof e.color === "string" && HEX.test(e.color)
      ? { color: e.color.toLowerCase() }
      : {}),
    group: text(e.group, MAX_LABEL) || "Icons",
    name,
    parts,
    ...(use ? { use } : {}),
  };
};

export function cleanKitIcons(value: unknown): KitIconSet | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const e = value as Record<string, unknown>;
  const seen = new Set<string>();
  const icons = (Array.isArray(e.icons) ? e.icons : [])
    .map(cleanIcon)
    .filter((icon): icon is KitIcon => {
      if (!icon || seen.has(icon.name)) {
        return false;
      }
      seen.add(icon.name);
      return true;
    })
    .slice(0, MAX_ICONS);
  if (icons.length === 0) {
    return null;
  }
  const grid = Number(e.grid);
  const stroke = Number(e.stroke);
  return {
    cap: pick(e.cap, ["butt", "round", "square"], "round"),
    grid: Number.isFinite(grid) && grid >= 8 && grid <= 256 ? grid : 24,
    icons,
    join: pick(e.join, ["bevel", "miter", "round"], "round"),
    label: text(e.label, MAX_LABEL),
    rules: text(e.rules, MAX_RULES),
    stroke: Number.isFinite(stroke) && stroke > 0 && stroke <= 8 ? stroke : 1.5,
  };
}

/**
 * An icon as a standalone SVG, in the given main and accent colors, at `size`
 * pixels a side (the grid's own size unless asked).
 */
export function kitIconSvg(
  set: KitIconSet,
  icon: KitIcon,
  main = "currentColor",
  accent = main,
  size = set.grid
): string {
  const accents = new Set(icon.accent);
  const parts = icon.parts
    .map((part, i) => {
      const color = accents.has(i) ? accent : main;
      const attrs = Object.entries(part.attrs)
        .map(([k, v]) => `${k}="${v}"`)
        .join(" ");
      return `<${part.tag} ${attrs} stroke="${color}" fill="${part.filled ? color : "none"}"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${set.grid} ${set.grid}" fill="none" stroke-width="${set.stroke}" stroke-linecap="${set.cap}" stroke-linejoin="${set.join}">${parts}</svg>`;
}
