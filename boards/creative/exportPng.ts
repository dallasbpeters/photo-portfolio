import { sizeFromTitle } from "../../config/adLayout";
import { shadowColorCss } from "../../config/itemShadow";
import { isRich } from "../../config/richText";
import type { BoardItem } from "../../types";
import { isDrawingConfig } from "../drawing/drawing";
import { fillImageOf } from "../drawing/shapePaint";
import { bakeFilters } from "../filters/bakeFilters";
import { currentImageUrl } from "../itemOutput";
import {
  drawWindowBar,
  isBrowserLayer,
  pageHeight,
  windowParts,
} from "./browserWindow";
import type { Box } from "./creativeModel";
import { drawRich } from "./drawRich";
import { exportFrameFill, exportLayers } from "./exportLayers";
import { drawCover, drawShape, drawTinted } from "./exportPaint";
import { anchorFractions, anchorOf, fitOf, tintOf } from "./imageAnchor";
import { imageRadius, layerRadius } from "./imageRadius";
import { layerOpacity } from "./layerOpacity";
import { layerShadow } from "./layerShadow";
import { rotationOf } from "./rotate";

/**
 * A frame's design, drawn to a PNG at its real pixel size.
 *
 * Drawn layer by layer onto a canvas rather than screenshotting the DOM, so
 * the result is the ad's own resolution (1080×1920 for a Story frame) however
 * small it looks on screen. Text takes its color, font and padding from the
 * element the editor rendered, so what exports is what was on screen.
 */

/** Pixel width to export at: the size in the frame's name, else 2× the frame. */
export const exportWidthFor = (frame: BoardItem): number =>
  sizeFromTitle(frame.body)?.w ?? Math.round(frame.width * 2);

const imageAt = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Couldn't load ${url}`));
    img.src = url;
  });

const SVG_URL = /\.svg(?:[?#]|$)/i;
const SVG_ROOT = /<svg\b[^>]*>/i;
const VIEW_BOX =
  /\bviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i;
const SVG_OPEN = /^<svg\b/i;
const SIZE_ATTR = /\s(width|height)\s*=\s*["'][^"']*["']/gi;
/** The longest side an SVG is drawn at before scaling: sharp at export size. */
const SVG_RASTER = 2048;
/**
 * Every CSS animation in an SVG jumped to its end. A picture is drawn at the
 * first moment of its animation, and a logo that reveals itself (the viaskai
 * logo starts hidden) came out empty in every export and mockup.
 */
const ANIMATIONS_ENDED =
  "<style>*,*::before,*::after{animation-delay:-3600s!important;animation-play-state:paused!important;transition:none!important}</style>";

/**
 * An SVG with the size it really has. One sized in percent (`width="100%"`,
 * as many logo exports are) has no size of its own as an image, and the
 * browser draws it at 300×150 — a different shape, so it came out cropped
 * ("RoleModel software" as "Rolel"). Its viewBox says its real shape; it's
 * given that shape, large enough to stay sharp, and drawn from a local copy.
 */
const sizedSvg = async (url: string): Promise<HTMLImageElement> => {
  const text = await (await fetch(url)).text();
  const root = SVG_ROOT.exec(text)?.[0];
  if (!root) {
    return imageAt(url);
  }
  const box = VIEW_BOX.exec(root);
  const vw = Number(box?.[1]);
  const vh = Number(box?.[2]);
  const k = SVG_RASTER / Math.max(vw, vh);
  const sized =
    vw > 0 && vh > 0
      ? root
          .replace(SIZE_ATTR, "")
          .replace(
            SVG_OPEN,
            `<svg width="${Math.round(vw * k)}" height="${Math.round(vh * k)}"`
          )
      : root;
  const local = URL.createObjectURL(
    new Blob([text.replace(root, `${sized}${ANIMATIONS_ENDED}`)], {
      type: "image/svg+xml",
    })
  );
  try {
    return await imageAt(local);
  } finally {
    URL.revokeObjectURL(local);
  }
};

/** How long a picture may take before the frame is drawn without it. */
const PICTURE_WAIT_MS = 20_000;

const withinTime = <T>(work: Promise<T>): Promise<T> =>
  Promise.race([
    work,
    new Promise<T>((_, reject) =>
      setTimeout(
        () => reject(new Error("The picture took too long")),
        PICTURE_WAIT_MS
      )
    ),
  ]);

export const loadImage = async (url: string): Promise<HTMLImageElement> => {
  if (SVG_URL.test(url)) {
    try {
      return await sizedSvg(url);
    } catch {
      // Unreadable as text: drawn as the browser draws it.
    }
  }
  return imageAt(url);
};

const SPACES = /(\s+)/;

const wrap = (
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number
): string[] =>
  text.split("\n").flatMap((paragraph) => {
    const words = paragraph.split(SPACES);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line + word;
      if (line && ctx.measureText(next.trimEnd()).width > width) {
        lines.push(line.trimEnd());
        line = word.trimStart();
      } else {
        line = next;
      }
    }
    lines.push(line.trimEnd());
    return lines;
  });

const TRANSFORMS: Record<string, (s: string) => string> = {
  capitalize: (s) => s.replace(/\b\p{L}/gu, (c) => c.toUpperCase()),
  lowercase: (s) => s.toLowerCase(),
  uppercase: (s) => s.toUpperCase(),
};

const CLEAR = new Set(["", "transparent", "rgba(0, 0, 0, 0)"]);

/** The box behind text, filling the layer's own box. */
const drawTextBox = (
  ctx: CanvasRenderingContext2D,
  css: CSSStyleDeclaration,
  w: number,
  h: number,
  scale: number
) => {
  if (CLEAR.has(css.backgroundColor)) {
    return;
  }
  const radius = (Number.parseFloat(css.borderTopLeftRadius) || 0) * scale;
  const box = new Path2D();
  box.roundRect(0, 0, w, h, Math.min(radius, w / 2, h / 2));
  ctx.fillStyle = css.backgroundColor;
  ctx.fill(box);
};

/** The outline's width and color, or null when the text has none. */
const outlineOf = (css: CSSStyleDeclaration, scale: number) => {
  const width =
    Number.parseFloat(css.getPropertyValue("-webkit-text-stroke-width")) *
    scale;
  const color = css.getPropertyValue("-webkit-text-stroke-color");
  return width > 0 && !CLEAR.has(color) ? { color, width } : null;
};

const drawText = (
  ctx: CanvasRenderingContext2D,
  item: BoardItem,
  el: HTMLElement | null,
  w: number,
  h: number,
  scale: number
) => {
  if (!el) {
    return;
  }
  const css = getComputedStyle(el);
  drawTextBox(ctx, css, w, h, scale);
  const outline = outlineOf(css, scale);
  const size = Number.parseFloat(css.fontSize) * scale;
  const font = `${css.fontStyle} ${css.fontWeight} ${size}px ${css.fontFamily}`;
  ctx.font = font;
  ctx.fillStyle = css.color;
  // From the baseline, as CSS sets a line: the font's own ascent and descent
  // centred in the line height. "top" put the em box's top there instead,
  // which for a display face with a tall ascent lifted the words ~4% of the
  // frame above where the page draws them.
  ctx.textBaseline = "alphabetic";
  ctx.fontKerning = css.fontKerning === "none" ? "none" : "normal";
  const tracking = Number.parseFloat(css.letterSpacing);
  if ("letterSpacing" in ctx && Number.isFinite(tracking)) {
    (
      ctx as CanvasRenderingContext2D & { letterSpacing: string }
    ).letterSpacing = `${tracking * scale}px`;
  }
  const pad = Number.parseFloat(css.paddingLeft) * scale || 0;
  const padTop = Number.parseFloat(css.paddingTop) * scale || 0;
  const lineHeight =
    css.lineHeight === "normal"
      ? size * 1.25
      : Number.parseFloat(css.lineHeight) * scale;
  const body = (TRANSFORMS[css.textTransform] ?? ((s: string) => s))(
    item.body ?? ""
  );
  const inner = Math.max(1, w - pad * 2);
  const align = css.textAlign;
  const side = align === "right" || align === "end" ? "right" : "left";
  ctx.textAlign = align === "center" ? "center" : side;
  const edge = side === "right" ? w - pad : pad;
  const x = align === "center" ? w / 2 : edge;
  const metrics = ctx.measureText("Hg");
  const ascent = metrics.fontBoundingBoxAscent ?? size * 0.8;
  const descent = metrics.fontBoundingBoxDescent ?? size * 0.2;
  // Half-leading, as CSS centres the font's content area in the line box.
  const baseline = (lineHeight - ascent - descent) / 2 + ascent;
  if (isRich(item.body)) {
    drawRich(ctx, {
      base: {
        family: css.fontFamily,
        size,
        style: css.fontStyle,
        weight: css.fontWeight,
      },
      baseline,
      body: item.body ?? "",
      fill: css.color,
      inner,
      lineHeight,
      outline,
      pad,
      padTop,
      textAlign: align,
      transform: TRANSFORMS[css.textTransform],
      w,
    });
    return;
  }
  wrap(ctx, body, inner).forEach((line, i) => {
    const y = padTop + i * lineHeight + baseline;
    if (outline) {
      // Under the fill, as paint-order draws it on the page.
      ctx.lineJoin = "round";
      ctx.lineWidth = outline.width;
      ctx.strokeStyle = outline.color;
      ctx.strokeText(line, x, y);
      ctx.fillStyle = css.color;
    }
    ctx.fillText(line, x, y);
  });
};

/**
 * A layer's box for print, in frame units: grown out past every frame edge it
 * touches by the bleed, so a background, a full-bleed picture or a band of
 * color runs off the trim instead of stopping at it and leaving a white
 * sliver when the cut wanders. A turned layer keeps its box.
 */
export const bleedBox = (
  item: Box & { rotation?: number | null },
  frame: Box,
  bleed: number
): Box => {
  if (bleed <= 0 || rotationOf(item as BoardItem)) {
    return { height: item.height, width: item.width, x: item.x, y: item.y };
  }
  const EDGE = 0.5;
  const left = item.x <= frame.x + EDGE ? bleed : 0;
  const top = item.y <= frame.y + EDGE ? bleed : 0;
  const right = item.x + item.width >= frame.x + frame.width - EDGE ? bleed : 0;
  const bottom =
    item.y + item.height >= frame.y + frame.height - EDGE ? bleed : 0;
  return {
    height: item.height + top + bottom,
    width: item.width + left + right,
    x: item.x - left,
    y: item.y - top,
  };
};

/** The drawing tools that make a box, which can grow without changing shape. */
const BOX_TOOLS = new Set(["rect", "rounded", "squircle"]);

/**
 * Whether a layer runs into the bleed when it touches the edge: pictures and
 * box-shaped fills do. Words never should, and a circle or star would only be
 * stretched out of shape.
 */
export const bleeds = (item: BoardItem): boolean => {
  if (item.kind === "drawing") {
    return isDrawingConfig(item.config) && BOX_TOOLS.has(item.config.tool);
  }
  // A fitted (contain) picture keeps its own size; growing its box into the
  // bleed would only move it.
  return (
    item.kind !== "text" && item.kind !== "note" && fitOf(item) === "cover"
  );
};

/** A browser node: its window bar, then its page from the top down. */
const drawBrowserWindow = (
  ctx: CanvasRenderingContext2D,
  item: BoardItem,
  pictures: Map<string, HTMLImageElement>,
  w: number,
  h: number,
  scale: number
) => {
  const parts = windowParts(item, item.width);
  const radius = layerRadius(item) * scale;
  if (radius > 0) {
    const clip = new Path2D();
    clip.roundRect(0, 0, w, h, Math.min(radius, w / 2, h / 2));
    ctx.clip(clip);
  }
  drawWindowBar(ctx, parts, item.width, scale);
  const picture = pictures.get(currentImageUrl(item) ?? "");
  if (picture) {
    // At the full width, cut only at the foot (browserWindow.pageHeight).
    const bar = parts.bar * scale;
    const room = new Path2D();
    room.rect(0, bar, w, Math.max(0, h - bar));
    ctx.clip(room);
    ctx.drawImage(picture, 0, bar, w, pageHeight(item) * scale);
  }
};

/**
 * The layer's drop shadow (creative/layerShadow). A box casts it from a
 * rounded rectangle drawn under the layer, before any clip could cut it off;
 * a shape casts it from its own outline, so the context keeps the shadow on
 * while the shape draws.
 */
const castShadow = (
  ctx: CanvasRenderingContext2D,
  item: BoardItem,
  w: number,
  h: number,
  scale: number
) => {
  const shadow = layerShadow(item);
  if (!shadow) {
    return;
  }
  ctx.shadowColor = shadowColorCss(shadow);
  ctx.shadowBlur = shadow.blur * scale;
  ctx.shadowOffsetX = shadow.x * scale;
  ctx.shadowOffsetY = shadow.y * scale;
  if (item.kind === "drawing") {
    return;
  }
  const spread = shadow.spread * scale;
  const corner = layerRadius(item) * scale;
  const box = new Path2D();
  box.roundRect(
    -spread,
    -spread,
    w + spread * 2,
    h + spread * 2,
    Math.max(0, corner + spread)
  );
  // As CSS draws a box shadow: only outside the box, so a see-through
  // picture shows nothing of the shape that casts it.
  const far =
    (Math.abs(shadow.x) +
      Math.abs(shadow.y) +
      shadow.blur * 2 +
      Math.abs(spread)) *
      scale +
    w +
    h;
  const outside = new Path2D();
  outside.rect(-far, -far, w + far * 2, h + far * 2);
  outside.roundRect(0, 0, w, h, Math.min(corner, w / 2, h / 2));
  ctx.save();
  ctx.clip(outside, "evenodd");
  ctx.fillStyle = "#000";
  ctx.fill(box);
  ctx.restore();
  ctx.shadowColor = "transparent";
};

/** One layer, drawn in place: the caller saves and restores the context. */
const drawLayer = (
  ctx: CanvasRenderingContext2D,
  item: BoardItem,
  frame: Box,
  scale: number,
  pictures: Map<string, HTMLImageElement>,
  textElementFor: (id: string) => HTMLElement | null
) => {
  const w = item.width * scale;
  const h = item.height * scale;
  ctx.translate((item.x - frame.x) * scale, (item.y - frame.y) * scale);
  const turn = rotationOf(item);
  if (turn) {
    // About the layer's centre, as it turns in the editor.
    ctx.translate(w / 2, h / 2);
    ctx.rotate((turn * Math.PI) / 180);
    ctx.translate(-w / 2, -h / 2);
  }
  ctx.globalAlpha = layerOpacity(item);
  castShadow(ctx, item, w, h, scale);
  if (item.kind === "drawing" && isDrawingConfig(item.config)) {
    drawShape(
      ctx,
      item.config,
      w,
      h,
      scale,
      pictures.get(fillImageOf(item.config) ?? "")
    );
  } else if (item.kind === "text" || item.kind === "note") {
    drawText(ctx, item, textElementFor(item.id), w, h, scale);
  } else if (isBrowserLayer(item)) {
    drawBrowserWindow(ctx, item, pictures, w, h, scale);
  } else {
    const picture = pictures.get(currentImageUrl(item) ?? "");
    if (picture) {
      const radius = imageRadius(item) * scale;
      if (radius > 0) {
        const clip = new Path2D();
        clip.roundRect(0, 0, w, h, Math.min(radius, w / 2, h / 2));
        ctx.clip(clip);
      }
      const tint = tintOf(item);
      if (tint) {
        drawTinted(ctx, picture, w, h, item, tint);
      } else {
        drawCover(
          ctx,
          picture,
          w,
          h,
          anchorFractions(anchorOf(item)),
          fitOf(item)
        );
      }
    }
  }
};

export const renderCreative = async (
  frame: Box,
  given: BoardItem[],
  pxWidth: number,
  textElementFor: (id: string) => HTMLElement | null,
  background: string | null = null
): Promise<Blob> => {
  // A placed component is drawn as its layers; a filtered picture as its
  // filter draws it (filters/bakeFilters.ts).
  const { layers, release } = await bakeFilters(exportLayers(given));
  const scale = pxWidth / frame.width;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(frame.width * scale);
  canvas.height = Math.round(frame.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("This browser can't draw the export");
  }
  // The colour asked for, else the frame's own (config/frameFill.ts).
  const ground = background ?? exportFrameFill(frame);
  if (ground) {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  // Pictures first, all at once, so the layers can then be drawn in order.
  // One that won't load (a web page pasted as a picture, a file since
  // deleted) is left out, as the board shows it broken, rather than failing
  // the whole frame: a PDF of two pages came out as nothing at all.
  const loaded = await Promise.allSettled(
    layers
      .map((item) => currentImageUrl(item) ?? fillImageOf(item.config))
      .filter((url): url is string => Boolean(url))
      .map(async (url) => [url, await withinTime(loadImage(url))] as const)
  );
  // Loaded, so the filtered stills can go.
  release();
  const pictures = new Map(
    loaded.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))
  );
  const fonts = layers
    .filter((item) => item.kind === "text" || item.kind === "note")
    .map((item) => textElementFor(item.id))
    .filter((el): el is HTMLElement => el !== null)
    .map((el) => {
      const css = getComputedStyle(el);
      return document.fonts
        .load(`${css.fontStyle} ${css.fontWeight} 32px ${css.fontFamily}`)
        .catch(() => undefined);
    });
  await Promise.all(fonts);
  for (const item of layers) {
    ctx.save();
    drawLayer(ctx, item, frame, scale, pictures, textElementFor);
    ctx.restore();
  }
  return await new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("The export came out empty")),
        "image/png"
      );
    } catch {
      reject(
        new Error(
          "An image on this design doesn't allow exporting. Replace it with an uploaded copy."
        )
      );
    }
  });
};

export const downloadBlob = (blob: Blob, name: string, ext = "png") => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name.replace(/[^\w.-]+/g, "-").replace(/-+/g, "-")}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};
