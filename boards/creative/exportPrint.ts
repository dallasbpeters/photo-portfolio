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
const ISO_SIZE = /\bA\d\b/;
/** The trim size in inches, read from the frame's print size (300 dpi). */
export const printSpecFor = (frame: BoardItem): PrintSpec => {
  const px = sizeFromTitle(frame.body) ?? {
    h: frame.height * 2,
    w: frame.width * 2,
  };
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
