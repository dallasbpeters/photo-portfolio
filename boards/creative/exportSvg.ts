import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { BoardItem } from "../../types";
import { DrawingView } from "../drawing/DrawingView";
import { isDrawingConfig } from "../drawing/drawing";
import { isSvgUrl } from "../io/svgRaster";
import { currentImageUrl } from "../itemOutput";
import {
  isBrowserLayer,
  pageHeight,
  windowBarSvg,
  windowParts,
} from "./browserWindow";
import { type Box, layersOf } from "./creativeModel";
import { exportFrameFill, exportLayers } from "./exportLayers";
import { fitOf } from "./imageAnchor";
import { layerOpacity } from "./layerOpacity";
import { layerShadow } from "./layerShadow";
import { type BaseFont, fontFor, richLines } from "./richCanvas";
import { rotationOf } from "./rotate";
import { withTextGhosts } from "./textGhosts";

/**
 * A frame (or a component's layers) as a real vector SVG: shapes as the
 * shapes they are, words as text in their face, an SVG picture inlined as
 * vectors and any other picture placed by its address. For a logo, which
 * has to open in the SVG editor and scale without going soft; the PNG
 * export (exportPng.ts) stays the way to a picture.
 */

const ESC: Record<string, string> = {
  "'": "&apos;",
  '"': "&quot;",
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};
const ESCAPABLE = /[&<>"']/g;
const esc = (s: string) => s.replace(ESCAPABLE, (c) => ESC[c] ?? c);
const n = (v: number) => Math.round(v * 100) / 100;
const PROLOG = /<\?xml[^>]*>\s*|<!DOCTYPE[^>]*>\s*/gi;
const SVG_OPEN = /<svg\b/i;
const SVG_OPEN_TAG = /<svg\b[^>]*>/i;
const SIZE_ATTR = /\s(width|height|x|y)="[^"]*"/gi;
const TRANSFORMS: Record<string, (s: string) => string> = {
  capitalize: (s) => s.replace(/\b\p{L}/gu, (c) => c.toUpperCase()),
  lowercase: (s) => s.toLowerCase(),
  uppercase: (s) => s.toUpperCase(),
};

/** Where a layer sits, turned and faded as it is on the board. */
const wrap = (item: BoardItem, frame: Box, inner: string): string => {
  const x = item.x - frame.x;
  const y = item.y - frame.y;
  const turn = rotationOf(item);
  const fade = layerOpacity(item);
  const attrs = [
    `transform="translate(${n(x)} ${n(y)})${turn ? ` rotate(${n(turn)} ${n(item.width / 2)} ${n(item.height / 2)})` : ""}"`,
    fade < 1 ? `opacity="${n(fade)}"` : "",
  ]
    .filter(Boolean)
    .join(" ");
  // Its drop shadow, from the layer's outline: SVG has no box shadow, and so
  // no spread either.
  const shadow = layerShadow(item);
  if (!shadow) {
    return `<g ${attrs}>${inner}</g>`;
  }
  const id = esc(`shadow-${item.id}`);
  const filter = `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="${shadow.x}" dy="${shadow.y}" stdDeviation="${n(shadow.blur / 2)}" flood-color="${shadow.color}" flood-opacity="${shadow.opacity}"/></filter>`;
  return `<g ${attrs}><defs>${filter}</defs><g filter="url(#${id})">${inner}</g></g>`;
};

const shapeSvg = (item: BoardItem): string => {
  if (!isDrawingConfig(item.config)) {
    return "";
  }
  // Drawn by the board's own shape renderer into a box off the page, and
  // read back as the SVG it made.
  const host = document.createElement("div");
  const root = createRoot(host);
  flushSync(() =>
    root.render(
      createElement(DrawingView, {
        config: item.config as never,
        height: item.height,
        width: item.width,
      })
    )
  );
  const markup = host.innerHTML;
  root.unmount();
  return markup.replace(
    SVG_OPEN,
    `<svg width="${n(item.width)}" height="${n(item.height)}" preserveAspectRatio="none"`
  );
};

/** A picture: an SVG one inlined as its vectors, any other by its address. */
const pictureSvg = async (item: BoardItem): Promise<string> => {
  const url = currentImageUrl(item);
  if (!url) {
    return "";
  }
  const aspect = fitOf(item) === "contain" ? "xMidYMid meet" : "xMidYMid slice";
  if (isSvgUrl(url)) {
    try {
      const text = (await (await fetch(url)).text()).replace(PROLOG, "");
      const open = text.match(SVG_OPEN_TAG)?.[0];
      if (open) {
        const sized = `${open.replace(SIZE_ATTR, "").replace(SVG_OPEN, `<svg x="0" y="0" width="${n(item.width)}" height="${n(item.height)}" preserveAspectRatio="${aspect}"`)}`;
        return text.replace(open, sized);
      }
    } catch {
      // Unreadable: placed by address below, as any picture is.
    }
  }
  return `<image href="${esc(url)}" width="${n(item.width)}" height="${n(item.height)}" preserveAspectRatio="${aspect}"/>`;
};

/** A browser node: its window bar, then its page from the top down. */
const browserSvg = (item: BoardItem): string => {
  const parts = windowParts(item, item.width);
  const url = currentImageUrl(item);
  // At the full width, cut only at the foot (browserWindow.pageHeight).
  const room = Math.max(0, item.height - parts.bar);
  const clip = `browser-${item.id}`;
  const page = url
    ? `<clipPath id="${esc(clip)}"><rect y="${n(parts.bar)}" width="${n(item.width)}" height="${n(room)}"/></clipPath><image clip-path="url(#${esc(clip)})" href="${esc(url)}" y="${n(parts.bar)}" width="${n(item.width)}" height="${n(pageHeight(item))}" preserveAspectRatio="none"/>`
    : "";
  return windowBarSvg(parts, item.width) + page;
};

/** Words as text in their own face, line by line, as the board sets them. */
const textSvg = (item: BoardItem, el: HTMLElement | null): string => {
  if (!el) {
    return "";
  }
  const css = getComputedStyle(el);
  const size = Number.parseFloat(css.fontSize) || 16;
  const base: BaseFont = {
    family: css.fontFamily,
    size,
    style: css.fontStyle,
    weight: css.fontWeight,
  };
  const pad = Number.parseFloat(css.paddingLeft) || 0;
  const padTop = Number.parseFloat(css.paddingTop) || 0;
  const lineHeight =
    css.lineHeight === "normal"
      ? size * 1.25
      : Number.parseFloat(css.lineHeight);
  const canvas = document.createElement("canvas").getContext("2d");
  if (!canvas) {
    return "";
  }
  canvas.font = `${base.style} ${base.weight} ${size}px ${base.family}`;
  const m = canvas.measureText("Hg");
  const ascent = m.fontBoundingBoxAscent ?? size * 0.8;
  const descent = m.fontBoundingBoxDescent ?? size * 0.2;
  const baseline = (lineHeight - ascent - descent) / 2 + ascent;
  const inner = Math.max(1, item.width - pad * 2);
  const lines = richLines(
    canvas,
    item.body ?? "",
    inner,
    base,
    TRANSFORMS[css.textTransform]
  );
  const align = css.textAlign;
  const tracking = Number.parseFloat(css.letterSpacing);
  const spacing = Number.isFinite(tracking)
    ? ` letter-spacing="${n(tracking)}"`
    : "";
  const out: string[] = [];
  lines.forEach((line, i) => {
    const full = line.width + line.indent;
    let x0 = pad + line.indent;
    if (align === "center") {
      x0 = (item.width - full) / 2 + line.indent;
    } else if (align === "right" || align === "end") {
      x0 = item.width - pad - full + line.indent;
    }
    const y = padTop + i * lineHeight + baseline;
    const pieces = line.marker
      ? [
          {
            font: fontFor(base, false, false),
            text: line.marker,
            x: -line.indent,
          },
          ...line.segments,
        ]
      : line.segments;
    for (const piece of pieces) {
      // The segment's own face: "italic 700 20px Family".
      const [style = "normal", weight = "400"] = piece.font.split(" ");
      out.push(
        `<text x="${n(x0 + piece.x)}" y="${n(y)}" font-family="${esc(base.family)}" font-size="${n(size)}" font-weight="${esc(weight)}" font-style="${esc(style)}" fill="${esc(css.color)}"${spacing} xml:space="preserve">${esc(piece.text)}</text>`
      );
    }
  });
  return out.join("");
};

/** Layers within a box as one SVG document, the box its whole size. */
export const layersSvg = async (
  box: Box,
  given: BoardItem[],
  title?: string | null
): Promise<string> => {
  const layers = exportLayers(given);
  return await withTextGhosts(layers, async (textElementFor) => {
    await Promise.all(
      layers
        .filter((i) => i.kind === "text" || i.kind === "note")
        .map((i) => textElementFor(i.id))
        .filter((el): el is HTMLElement => el !== null)
        .map((el) => {
          const css = getComputedStyle(el);
          return document.fonts
            .load(`${css.fontStyle} ${css.fontWeight} 32px ${css.fontFamily}`)
            .catch(() => undefined);
        })
    );
    const parts: string[] = [];
    for (const item of layers) {
      let inner = "";
      if (item.kind === "text" || item.kind === "note") {
        inner = textSvg(item, textElementFor(item.id));
      } else if (item.kind === "drawing") {
        inner = shapeSvg(item);
      } else if (isBrowserLayer(item)) {
        inner = browserSvg(item);
      } else {
        // biome-ignore lint/performance/noAwaitInLoops: in order, a picture at a time
        inner = await pictureSvg(item);
      }
      if (inner) {
        parts.push(wrap(item, box, inner));
      }
    }
    const name = title?.trim() ? `<title>${esc(title.trim())}</title>` : "";
    // The frame's own colour (config/frameFill.ts), under every layer.
    const fill = exportFrameFill(box);
    const ground = fill
      ? `<rect width="${n(box.width)}" height="${n(box.height)}" fill="${esc(fill)}"/>`
      : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${n(box.width)}" height="${n(box.height)}" viewBox="0 0 ${n(box.width)} ${n(box.height)}">${name}${ground}${parts.join("")}</svg>`;
  });
};

/** A frame and everything in it, as a vector SVG named after the frame. */
export const frameSvg = (frame: BoardItem, items: BoardItem[]) =>
  layersSvg(frame, layersOf(frame, items), frame.body);
