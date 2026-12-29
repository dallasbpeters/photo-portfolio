import type PptxGenJS from "pptxgenjs";
import { pageDesignOf } from "../../config/pageDesign";
import { blocksOf, markerOf } from "../../config/richText";
import type { BoardItem } from "../../types";
import { layerKind } from "../creative/creativeModel";
import { exportFrameFill, exportLayers } from "../creative/exportLayers";
import { renderCreative } from "../creative/exportPng";
import { layerOpacity } from "../creative/layerOpacity";
import { layerShadow } from "../creative/layerShadow";
import { rotationOf } from "../creative/rotate";
import { withTextGhosts } from "../creative/textGhosts";
import { deckFrames } from "../present/deckSlides";
import { renderFrameBlob } from "./frameRender";
import { frameShows } from "./frameShows";

/**
 * A deck as a PowerPoint file, a slide per frame.
 *
 * Words become text boxes, to edit in PowerPoint. A plain picture becomes a
 * picture of its own, to move or swap. Everything else (shapes, gradients,
 * shadows, turned pictures) is drawn as the board draws it and goes in as one
 * picture for each run of layers between the words, so the slide keeps its
 * look and its order.
 *
 * Loaded on a click: PowerPoint's writer is heavy.
 */

/** PowerPoint's widescreen width, in inches; the longer side of any deck. */
const LONG_SIDE = 13.333;
const POINTS = 72;
/** How many pixels a slide's width is drawn at. */
const PIXELS = 1920;
const BOLD = 600;
const OPAQUE = 250;
const PROBE = 64;
const JPEG_QUALITY = 0.9;
const QUOTES = /["']/g;

/** A run of layers drawn together, or one text layer. */
export type SlidePart =
  | { item: BoardItem; kind: "picture" }
  | { item: BoardItem; kind: "text" }
  | { items: BoardItem[]; kind: "drawn" };

/** Whether a picture can stand alone: nothing of it falls outside its box. */
const standsAlone = (item: BoardItem): boolean =>
  layerKind(item) === "image" && !layerShadow(item) && !rotationOf(item);

/** The slide's layers, back to front, as PowerPoint gets them. */
export const slideParts = (layers: BoardItem[]): SlidePart[] => {
  const parts: SlidePart[] = [];
  for (const item of layers) {
    if (layerKind(item) === "text") {
      if (item.body?.trim()) {
        parts.push({ item, kind: "text" });
      }
      continue;
    }
    if (standsAlone(item)) {
      parts.push({ item, kind: "picture" });
      continue;
    }
    const last = parts.at(-1);
    if (last?.kind === "drawn") {
      last.items.push(item);
    } else {
      parts.push({ items: [item], kind: "drawn" });
    }
  }
  return parts;
};

const canvasOf = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("This browser can't draw the slides");
  }
  return { canvas, ctx };
};

/** Any CSS color as PowerPoint writes it: hex, and how see-through it is. */
export const pptxColor = (
  css: string,
  opacity = 1
): { color: string; transparency: number } => {
  const { ctx } = canvasOf(1, 1);
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = ctx.getImageData(0, 0, 1, 1).data;
  const hex = [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
  return {
    color: hex.toUpperCase(),
    transparency: Math.round((1 - (a / 255) * opacity) * 100),
  };
};

const dataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("A picture couldn't be read"));
    reader.readAsDataURL(blob);
  });

/** A photo as JPEG, which is a tenth of the size; PNG where it shows through. */
const pictureData = async (png: Blob): Promise<string> => {
  const bitmap = await createImageBitmap(png);
  try {
    const probe = canvasOf(PROBE, PROBE);
    probe.ctx.drawImage(bitmap, 0, 0, PROBE, PROBE);
    const { data } = probe.ctx.getImageData(0, 0, PROBE, PROBE);
    if (data.some((value, at) => at % 4 === 3 && value < OPAQUE)) {
      return await dataUrl(png);
    }
    const { canvas, ctx } = canvasOf(bitmap.width, bitmap.height);
    ctx.drawImage(bitmap, 0, 0);
    return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  } finally {
    bitmap.close();
  }
};

/** Where a frame sits on the slide: whole, in the middle. */
interface Place {
  /** Inches for each unit of the board. */
  k: number;
  x: number;
  y: number;
}

const placeOf = (frame: BoardItem, w: number, h: number): Place => {
  const k = Math.min(w / frame.width, h / frame.height);
  return {
    k,
    x: (w - frame.width * k) / 2,
    y: (h - frame.height * k) / 2,
  };
};

const CASES: Record<string, (text: string) => string> = {
  capitalize: (s) => s.replace(/\b\p{L}/gu, (c) => c.toUpperCase()),
  lowercase: (s) => s.toLowerCase(),
  uppercase: (s) => s.toUpperCase(),
};

const alignOf = (css: CSSStyleDeclaration): "center" | "left" | "right" => {
  const align = css.textAlign;
  if (align === "center") {
    return "center";
  }
  return align === "right" || align === "end" ? "right" : "left";
};

/** The words, with their bold, italic and links, a line after a line. */
const wordsOf = (
  body: string,
  css: CSSStyleDeclaration
): PptxGenJS.TextProps[] => {
  const cased = CASES[css.textTransform] ?? ((s: string) => s);
  const bold = Number(css.fontWeight) >= BOLD;
  const italic = css.fontStyle === "italic";
  return blocksOf(body).flatMap((block) => {
    const marker = markerOf(block);
    const runs = block.runs.map((run) => ({
      options: {
        bold: bold || run.bold,
        breakLine: false,
        italic: italic || run.italic,
        ...(run.href ? { hyperlink: { url: run.href } } : {}),
      },
      text: cased(run.text),
    }));
    const [first] = runs;
    const last = runs.at(-1);
    if (first && marker) {
      first.text = `${marker} ${first.text}`;
    }
    if (last) {
      last.options.breakLine = true;
    }
    return runs;
  });
};

const px = (value: string): number => Number.parseFloat(value) || 0;

const addWords = (
  slide: PptxGenJS.Slide,
  item: BoardItem,
  frame: BoardItem,
  place: Place,
  css: CSSStyleDeclaration
) => {
  const { k } = place;
  const opacity = layerOpacity(item);
  const box = {
    h: item.height * k,
    rotate: (rotationOf(item) + 360) % 360,
    w: item.width * k,
    x: place.x + (item.x - frame.x) * k,
    y: place.y + (item.y - frame.y) * k,
  };
  const back = pptxColor(css.backgroundColor, opacity);
  if (back.transparency < 100) {
    const radius = px(css.borderTopLeftRadius) * k;
    slide.addShape(radius > 0 ? "roundRect" : "rect", {
      ...box,
      fill: back,
      ...(radius > 0 ? { rectRadius: radius } : {}),
    });
  }
  const size = px(css.fontSize);
  const line = css.lineHeight === "normal" ? size * 1.25 : px(css.lineHeight);
  const stroke = px(css.getPropertyValue("-webkit-text-stroke-width"));
  const ink = pptxColor(css.color, opacity);
  const [pad, padTop] = [px(css.paddingLeft) * k, px(css.paddingTop) * k];
  slide.addText(wordsOf(item.body ?? "", css), {
    ...box,
    align: alignOf(css),
    charSpacing: px(css.letterSpacing) * k * POINTS,
    color: ink.color,
    fontFace: (css.fontFamily.split(",")[0] ?? "").replace(QUOTES, "").trim(),
    fontSize: Math.max(1, Math.round(size * k * POINTS * 10) / 10),
    h: Math.max(0.1, box.h - padTop * 2),
    lineSpacing: line * k * POINTS,
    margin: 0,
    transparency: ink.transparency,
    valign: "top",
    w: Math.max(0.1, box.w - pad * 2),
    wrap: true,
    x: box.x + pad,
    y: box.y + padTop,
    ...(stroke > 0
      ? {
          outline: {
            color: pptxColor(css.getPropertyValue("-webkit-text-stroke-color"))
              .color,
            // The board strokes both sides of the edge and paints the fill
            // over the inner half; PowerPoint's outline is the outer half.
            size: (stroke / 2) * k * POINTS,
          },
        }
      : {}),
  });
};

/** Layers drawn as the board draws them, as one picture filling `box`. */
const addDrawn = async (
  slide: PptxGenJS.Slide,
  items: BoardItem[],
  box: BoardItem,
  frame: BoardItem,
  place: Place
) => {
  const width = Math.max(1, Math.round((box.width / frame.width) * PIXELS));
  // Only these layers: the frame's own colour is the slide's background.
  const png = await renderCreative(
    { height: box.height, width: box.width, x: box.x, y: box.y },
    items,
    width,
    () => null
  );
  slide.addImage({
    data: await pictureData(png),
    h: box.height * place.k,
    w: box.width * place.k,
    x: place.x + (box.x - frame.x) * place.k,
    y: place.y + (box.y - frame.y) * place.k,
  });
};

const addSlide = async (
  slide: PptxGenJS.Slide,
  frame: BoardItem,
  items: BoardItem[],
  place: Place
) => {
  if (pageDesignOf(frame.config)) {
    slide.addImage({
      data: await pictureData(await renderFrameBlob(frame, items)),
      h: frame.height * place.k,
      w: frame.width * place.k,
      x: place.x,
      y: place.y,
    });
    return;
  }
  // The frame's own colour (config/frameFill.ts) as the slide's.
  const fill = exportFrameFill(frame);
  if (fill) {
    slide.background = { color: fill.slice(1, 7) };
  }
  const { layers, release } = await frameShows(frame, items);
  try {
    await withTextGhosts(layers, async (textElementFor) => {
      // A placed component as its layers, so the words in it stay words.
      for (const part of slideParts(exportLayers(layers))) {
        if (part.kind === "text") {
          const el = textElementFor(part.item.id);
          if (el) {
            addWords(slide, part.item, frame, place, getComputedStyle(el));
          }
          continue;
        }
        const [drawn, box] =
          part.kind === "picture"
            ? [[part.item], part.item]
            : [part.items, frame];
        // biome-ignore lint/performance/noAwaitInLoops: in order, as they stack, and one canvas at a time for memory
        await addDrawn(slide, drawn, box, frame, place);
      }
    });
  } finally {
    release();
  }
};

/** The deck as a .pptx file, or null when the board has no slides. */
export const deckPptx = async (
  title: string,
  items: BoardItem[],
  onProgress?: (done: number, total: number) => void
): Promise<Blob | null> => {
  const frames = deckFrames(items);
  const [first] = frames;
  if (!first) {
    return null;
  }
  const { default: Pptx } = await import("pptxgenjs");
  const deck = new Pptx();
  const unit = LONG_SIDE / Math.max(first.width, first.height);
  const [width, height] = [first.width * unit, first.height * unit];
  deck.defineLayout({ height, name: "DECK", width });
  deck.layout = "DECK";
  deck.title = title;
  for (const [at, frame] of frames.entries()) {
    onProgress?.(at, frames.length);
    // biome-ignore lint/performance/noAwaitInLoops: one slide's canvases at a time, for memory
    await addSlide(
      deck.addSlide(),
      frame,
      items,
      placeOf(frame, width, height)
    );
  }
  onProgress?.(frames.length, frames.length);
  return (await deck.write({ outputType: "blob" })) as Blob;
};
