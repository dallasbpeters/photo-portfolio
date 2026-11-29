import { parseFontRef } from "./fontRef.js";
import { parsePaletteToken } from "./paletteBinding.js";

/**
 * How a brand kit draws the nodes on its boards: every node, from Generate to
 * a Prompt to a Browser, in one look.
 *
 * Kept as plain values on the kit and turned into CSS custom properties on
 * the board (`nodeStyleVars`). The node stylesheets read each property with
 * today's look as the fallback, so a kit that sets nothing, or sets one thing,
 * changes nothing else.
 *
 * Dependency-free, like config/canvas.ts: the API cleans it, the board applies
 * it and the kit editor previews it.
 */

export const NODE_SHADOWS = ["none", "soft", "lifted", "deep"] as const;
export type NodeShadow = (typeof NODE_SHADOWS)[number];

export interface NodeStyle {
  /** The node's ground. */
  background?: string;
  /** The body's font: a font ref (config/fontRef.ts), or a family name. */
  bodyFont?: string;
  /** Space inside the body, round the fields, in pixels. */
  bodyPadding?: number;
  /** In pixels. */
  bodySize?: number;
  /** The node's outline. */
  border?: string;
  /** In pixels; 0 for none. */
  borderWidth?: number;
  /** The wiring dots: one color, or one per thing a wire carries. */
  handle?: string;
  handleImage?: string;
  /** In pixels, at 100% zoom. */
  handleSize?: number;
  handleText?: string;
  handleVideo?: string;
  /** The title bar's ground. */
  headerBackground?: string;
  /** The title bar's text. */
  headerInk?: string;
  /** Space inside the title bar, in pixels. */
  headerPadding?: number;
  /** The body's text. */
  ink?: string;
  /** In pixels. */
  radius?: number;
  shadow?: NodeShadow;
  titleFont?: string;
  /** In pixels. */
  titleSize?: number;
  /** Small caps on the title, as the default look has. */
  titleUppercase?: boolean;
  /** 100–900. */
  titleWeight?: number;
}

export const NODE_STYLE_COLORS = [
  "background",
  "border",
  "headerBackground",
  "headerInk",
  "handle",
  "handleImage",
  "handleText",
  "handleVideo",
  "ink",
] as const satisfies readonly (keyof NodeStyle)[];

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
/** `oklch(62.4% 0.181 255.3)`, with an optional `/ alpha`, as the repo writes it. */
const OKLCH =
  /^oklch\(\s*[\d.]+%?\s+[\d.]+\s+[\d.]+(?:deg)?\s*(?:\/\s*[\d.]+%?\s*)?\)$/;
/** A font ref or family: letters, digits, spaces and the few joiners refs use. */
const FONT = /^[\w .:/+,'-]{1,120}$/;

/**
 * An OKLCH or hex color, or a link to a palette color
 * (config/paletteBinding.ts), kept as it was picked: a link follows the
 * palette when the kit changes it.
 */
const color = (v: unknown): string | undefined => {
  if (typeof v !== "string") {
    return;
  }
  const value = v.trim().toLowerCase();
  return HEX.test(value) || OKLCH.test(value) || parsePaletteToken(value)
    ? value
    : undefined;
};

const between = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.round(Math.min(max, Math.max(min, v)))
    : undefined;

const font = (v: unknown): string | undefined =>
  typeof v === "string" && FONT.test(v.trim()) ? v.trim() : undefined;

/** Only the values that are well formed; null when none are. */
export const cleanNodeStyle = (raw: unknown): NodeStyle | null => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const o = raw as Record<string, unknown>;
  const out: NodeStyle = {};
  for (const key of NODE_STYLE_COLORS) {
    const c = color(o[key]);
    if (c) {
      out[key] = c;
    }
  }
  const numbers: [keyof NodeStyle, number, number][] = [
    ["borderWidth", 0, 8],
    ["radius", 0, 40],
    ["bodySize", 9, 24],
    ["titleSize", 9, 28],
    ["titleWeight", 100, 900],
    ["handleSize", 6, 24],
    ["headerPadding", 0, 48],
    ["bodyPadding", 0, 48],
  ];
  for (const [key, min, max] of numbers) {
    const n = between(o[key], min, max);
    if (n !== undefined) {
      (out as Record<string, unknown>)[key] = n;
    }
  }
  for (const key of ["bodyFont", "titleFont"] as const) {
    const f = font(o[key]);
    if (f) {
      out[key] = f;
    }
  }
  if (
    typeof o.shadow === "string" &&
    (NODE_SHADOWS as readonly string[]).includes(o.shadow)
  ) {
    out.shadow = o.shadow as NodeShadow;
  }
  if (typeof o.titleUppercase === "boolean") {
    out.titleUppercase = o.titleUppercase;
  }
  return Object.keys(out).length > 0 ? out : null;
};

const SHADOW_CSS: Record<NodeShadow, string> = {
  deep: "0 18px 40px -12px rgb(0 0 0 / 0.45), 0 4px 10px rgb(0 0 0 / 0.18)",
  lifted: "0 8px 22px -8px rgb(0 0 0 / 0.32), 0 2px 5px rgb(0 0 0 / 0.12)",
  none: "none",
  soft: "0 2px 8px -2px rgb(0 0 0 / 0.18)",
};

const QUOTES = /"/g;

/** A font value as a CSS family: a ref names its family; else it is one. */
export const nodeFontFamily = (value: string): string => {
  const family = parseFontRef(value)?.family ?? value;
  return `"${family.replace(QUOTES, "")}", system-ui, sans-serif`;
};

/** The custom properties a kit's node style sets, for a `style` attribute. */
export const nodeStyleVars = (
  style: NodeStyle | null | undefined
): Record<string, string> => {
  if (!style) {
    return {};
  }
  const vars: Record<string, string> = {};
  const set = (name: string, value: string | undefined) => {
    if (value !== undefined) {
      vars[name] = value;
    }
  };
  const px = (n: number | undefined) =>
    n === undefined ? undefined : `${n}px`;
  set("--node-bg", style.background);
  set("--node-ink", style.ink);
  set("--node-border", style.border);
  set("--node-border-width", px(style.borderWidth));
  set("--node-radius", px(style.radius));
  set("--node-shadow", style.shadow ? SHADOW_CSS[style.shadow] : undefined);
  set("--node-header-bg", style.headerBackground);
  set("--node-header-ink", style.headerInk);
  set("--node-title-font", style.titleFont && nodeFontFamily(style.titleFont));
  set("--node-title-size", px(style.titleSize));
  set("--node-title-weight", style.titleWeight?.toString());
  let titleTransform: string | undefined;
  if (style.titleUppercase !== undefined) {
    titleTransform = style.titleUppercase ? "uppercase" : "none";
  }
  set("--node-title-transform", titleTransform);
  set("--node-body-font", style.bodyFont && nodeFontFamily(style.bodyFont));
  set("--node-body-size", px(style.bodySize));
  set("--node-handle", style.handle);
  set("--node-handle-image", style.handleImage);
  set("--node-handle-text", style.handleText);
  set("--node-handle-video", style.handleVideo);
  set("--node-handle-size", px(style.handleSize));
  set("--node-header-padding", px(style.headerPadding));
  set("--node-body-padding", px(style.bodyPadding));
  return vars;
};
