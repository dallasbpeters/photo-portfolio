import { browserConfigOf } from "../../../config/nodes/browser.js";
import type { BoardItem } from "../../types";

/**
 * A browser node set on a frame is drawn as the browser window it is on the
 * board: a window bar with its three buttons and the page's address, and the
 * page's screenshot under it. One set of measures, drawn three ways: on the
 * artboard (BrowserWindowLayer), into a PNG (exportPng.ts) and into an SVG
 * (exportSvg.ts), so the frame looks the same in each.
 */

export const isBrowserLayer = (item: BoardItem): boolean =>
  item.kind === "op" && item.nodeType === "browser";

/** The window's colors, as Safari draws its light and dark windows. */
const THEMES = {
  dark: { bar: "#2a2a2c", edge: "#121214", field: "#3a3a3c", ink: "#d1d1d6" },
  light: { bar: "#ececec", edge: "#d4d4d4", field: "#ffffff", ink: "#5f6368" },
} as const;

export type WindowColors = (typeof THEMES)[keyof typeof THEMES];

const LIGHTS = ["#ff5f57", "#febc2e", "#28c840"];

const WWW = /^www\./;

const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(WWW, "");
  } catch {
    return url;
  }
};

/**
 * How tall the page is drawn in a layer: at the layer's full width, in the
 * capture's own proportions. Taller than the room under the bar, it is cut
 * at its foot; a page is never cut at its sides.
 */
export const pageHeight = (item: BoardItem): number => {
  const shot = browserConfigOf(item.config).capture;
  return shot && shot.width > 0
    ? (item.width * shot.height) / shot.width
    : item.height;
};

export interface WindowParts {
  /** The bar's height: the page starts this far down. */
  bar: number;
  colors: WindowColors;
  field: { h: number; r: number; w: number; x: number; y: number };
  lights: { cx: number; cy: number; fill: string; r: number }[];
  text: { size: number; value: string; x: number; y: number };
}

/** The window's parts for a layer `w` wide, in the layer's own units. */
export const windowParts = (item: BoardItem, w: number): WindowParts => {
  // About the board node's 44px bar on its 1280px page, kept in proportion.
  const bar = Math.max(16, Math.min(w * 0.034, 72));
  const r = bar * 0.13;
  const lights = LIGHTS.map((fill, i) => ({
    cx: bar * 0.5 + i * r * 3,
    cy: bar / 2,
    fill,
    r,
  }));
  const fh = bar * 0.62;
  const fw = Math.min(w * 0.46, Math.max(w - bar * 6, bar * 4));
  const field = {
    h: fh,
    r: fh * 0.3,
    w: fw,
    x: (w - fw) / 2,
    y: (bar - fh) / 2,
  };
  const { pageUrl, url, windowTheme } = browserConfigOf(item.config);
  const size = fh * 0.5;
  return {
    bar,
    colors: THEMES[windowTheme],
    field,
    lights,
    text: {
      size,
      value: hostOf(pageUrl || url),
      x: w / 2,
      // The baseline, so the letters sit in the middle of the field.
      y: bar / 2 + size * 0.36,
    },
  };
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const n = (v: number) => String(Math.round(v * 100) / 100);

/** The window bar as SVG, at the top of a layer `w` wide. */
export const windowBarSvg = (p: WindowParts, w: number): string =>
  [
    `<rect width="${n(w)}" height="${n(p.bar)}" fill="${p.colors.bar}"/>`,
    `<rect y="${n(p.bar - 1)}" width="${n(w)}" height="1" fill="${p.colors.edge}"/>`,
    ...p.lights.map(
      (l) =>
        `<circle cx="${n(l.cx)}" cy="${n(l.cy)}" r="${n(l.r)}" fill="${l.fill}"/>`
    ),
    `<rect x="${n(p.field.x)}" y="${n(p.field.y)}" width="${n(p.field.w)}" height="${n(p.field.h)}" rx="${n(p.field.r)}" fill="${p.colors.field}"/>`,
    p.text.value
      ? `<text x="${n(p.text.x)}" y="${n(p.text.y)}" font-family="system-ui, -apple-system, sans-serif" font-size="${n(p.text.size)}" fill="${p.colors.ink}" text-anchor="middle">${esc(p.text.value)}</text>`
      : "",
  ].join("");

/** The window bar painted onto a canvas, `scale` canvas pixels to a unit. */
export const drawWindowBar = (
  ctx: CanvasRenderingContext2D,
  p: WindowParts,
  w: number,
  scale: number
) => {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = p.colors.bar;
  ctx.fillRect(0, 0, w, p.bar);
  ctx.fillStyle = p.colors.edge;
  ctx.fillRect(0, p.bar - 1, w, 1);
  for (const l of p.lights) {
    ctx.fillStyle = l.fill;
    ctx.beginPath();
    ctx.arc(l.cx, l.cy, l.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = p.colors.field;
  ctx.beginPath();
  ctx.roundRect(p.field.x, p.field.y, p.field.w, p.field.h, p.field.r);
  ctx.fill();
  if (p.text.value) {
    ctx.fillStyle = p.colors.ink;
    ctx.font = `${p.text.size}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(p.text.value, p.text.x, p.text.y, p.field.w * 0.92);
  }
  ctx.restore();
};
