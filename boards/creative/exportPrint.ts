import { PRINT_DPI, sizeFromTitle } from "../../config/adLayout";
import {
  apiBase,
  jsonHeaders,
  readPageError,
} from "../../services/portfolioService";
import type { BoardItem } from "../../types";
import { printHtml } from "./printHtml";
import { pdfFrom, sheetPayload } from "./printTransport";
import { withTextGhosts } from "./textGhosts";

/**
 * A print-ready PDF of a frame, fully vector, with bleed
 * (layers touching the edge run past the trim) and, if asked, crop marks in
 * a margin outside it. The PDF's TrimBox and BleedBox say where the cut and
 * the bleed are, so a print shop's software reads them without being told.
 */

export interface PrintOptions {
  bleed: boolean;
  /** Converted to CMYK after it's printed (io/outlinePdf.ts). */
  cmyk: boolean;
  marks: boolean;
}

export interface PrintSpec {
  bleedIn: number;
  heightIn: number;
  widthIn: number;
}

/** US sizes bleed an eighth of an inch; A sizes the usual 3 mm. */
const US_BLEED = 0.125;
const ISO_BLEED = 3 / 25.4;
const MARKS_IN = 0.25;
/** A sizes, DL, and anything sized in millimetres (config/adLayout.ts). */
const ISO_SIZE = /\bA\d\b|\bDL\b|\d\s*mm\b/;
/** The trim size in inches, read from the frame's print size (300 dpi). */
/**
 * Trim sizes in inches a print frame is cut to. A frame with no size in its
 * title is usually drawn at half its print pixels (the canvas's own frames),
 * but one made at full size (a synced card, 1050×600) is that size already.
 */
const TRIM_SIZES: [number, number][] = [
  [3.5, 2],
  [85 / 25.4, 55 / 25.4],
  [4, 6],
  [5, 7],
  [8.5, 11],
  [8.5, 14],
  [11, 17],
  [9.5, 4.125],
  [210 / 25.4, 297 / 25.4],
  [148 / 25.4, 210 / 25.4],
  [297 / 25.4, 420 / 25.4],
];
/** Near enough to a trim size to be meant as it: within 3%. */
const NEAR = 0.03;

const trimSizeAt = (w: number, h: number): { h: number; w: number } | null => {
  const wIn = w / PRINT_DPI;
  const hIn = h / PRINT_DPI;
  for (const [a, b] of TRIM_SIZES) {
    for (const [tw, th] of [
      [a, b],
      [b, a],
    ] as const) {
      if (Math.abs(wIn / tw - 1) <= NEAR && Math.abs(hIn / th - 1) <= NEAR) {
        return { h: th * PRINT_DPI, w: tw * PRINT_DPI };
      }
    }
  }
  return null;
};

/** The frame's print size in pixels at 300 dpi. */
const printPixelsOf = (frame: BoardItem): { h: number; w: number } =>
  sizeFromTitle(frame.body) ??
  // Half size first: a half-size letter frame would otherwise pass for a
  // full-size half letter.
  trimSizeAt(frame.width * 2, frame.height * 2) ??
  trimSizeAt(frame.width, frame.height) ?? {
    h: frame.height * 2,
    w: frame.width * 2,
  };

export const printSpecFor = (frame: BoardItem): PrintSpec => {
  const px = printPixelsOf(frame);
  const iso = ISO_SIZE.test(frame.body ?? "");
  return {
    bleedIn: iso ? ISO_BLEED : US_BLEED,
    heightIn: px.h / PRINT_DPI,
    widthIn: px.w / PRINT_DPI,
  };
};

/**
 * The print PDF, made on the server: the sheet goes as HTML and comes back
 * with the trim and bleed boxes set. The final pass outlines the text and
 * applies the requested print color space before download.
 */
export const exportPrintPdf = async (
  frame: BoardItem,
  layers: BoardItem[],
  /**
   * The editor's live text, for each text layer's font and size. Null away
   * from the editor (the Mac sync, the client area): the text is laid out
   * off screen instead, the way a PNG export does. Without either, every
   * text layer was left out of the PDF.
   */
  textElementFor: ((id: string) => HTMLElement | null) | null,
  options: PrintOptions
): Promise<{ blob: Blob; spec: PrintSpec }> => {
  const spec = printSpecFor(frame);
  const layout = {
    bleedIn: options.bleed ? spec.bleedIn : 0,
    heightIn: spec.heightIn,
    marksIn: options.marks ? MARKS_IN : 0,
    widthIn: spec.widthIn,
  };
  const html = textElementFor
    ? await printHtml(frame, layers, textElementFor, layout)
    : await withTextGhosts(layers, (ghostFor) =>
        printHtml(frame, layers, ghostFor, layout)
      );
  const res = await fetch(`${apiBase()}/api/boards/print-pdf`, {
    body: JSON.stringify({
      ...layout,
      ...(await sheetPayload(html)),
      origin: window.location.origin,
    }),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, "Could not make the print PDF"));
  }
  const pdf = await pdfFrom(res);
  const { outlinePdf } = await import("../io/outlinePdf");
  return { blob: await outlinePdf(pdf, options.cmyk), spec };
};

/**
 * Ids in one page's SVG, made its own, so a back's pattern or gradient
 * doesn't paint with the front's when both sit in one sheet.
 */
export const ownIds = (svg: string, prefix: string): string =>
  svg
    .replace(/\bid="([^"]+)"/g, `id="${prefix}$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}$1)`)
    .replace(/href="#([^"]+)"/g, `href="#${prefix}$1"`);

/**
 * Studio pages already drawn as SVG (a card's sides, a letterhead), one
 * PDF page each, printed by the server so they stay vector (the old way
 * drew each page as a JPEG). The SVGs hold their text as outlines and
 * their pictures as data, so the server needs nothing else. All pages are
 * one size; no bleed, since an SVG stops at its edge.
 */
export const exportSvgPagesPdf = async (
  pages: string[],
  size: { heightIn: number; widthIn: number },
  cmyk = false
): Promise<Blob> => {
  const w = Math.round(size.widthIn * 1000) / 1000;
  const h = Math.round(size.heightIn * 1000) / 1000;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
@page{size:${w}in ${h}in;margin:0}
html,body{margin:0;padding:0;background:#fff}
.page{position:relative;width:${w}in;height:${h}in;overflow:hidden;break-after:page}
.page:last-child{break-after:auto}
.page>svg{display:block;width:100%;height:100%}
</style>
</head>
<body>
${pages.map((svg, i) => `<div class="page">${ownIds(svg, `p${i}-`)}</div>`).join("\n")}
</body>
</html>
`;
  const res = await fetch(`${apiBase()}/api/boards/print-pdf`, {
    body: JSON.stringify({
      bleedIn: 0,
      heightIn: size.heightIn,
      marksIn: 0,
      widthIn: size.widthIn,
      ...(await sheetPayload(html)),
      origin: window.location.origin,
    }),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, "Could not make the print PDF"));
  }
  const pdf = await pdfFrom(res);
  const { outlinePdf } = await import("../io/outlinePdf");
  return await outlinePdf(pdf, cmyk);
};
