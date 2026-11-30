import { groupFromTitle } from "../../../config/adLayout";
import type { BoardItem } from "../../types";
import { exportWidthFor } from "../creative/exportPng";
import { printSpecFor } from "../creative/exportPrint";
import { downloadableFrames } from "./downloadableFrames";
import { renderFrameAt } from "./frameRender";
import { jpegPage, type PdfPage, slidesPdf } from "./slidesPdf";

/**
 * Every designed frame on a board as one PDF, a page per frame, in reading
 * order: what a visitor downloads to read or print the whole thing.
 *
 * A print frame (Letter, A4) prints at its paper size; any other is sized
 * from its pixels at 96 dpi, as a deck slide is. Each page is drawn
 * fresh at `density` × the frame's size, so type stays sharp when zoomed.
 */

const POINTS_PER_INCH = 72;

/** The page's printed size in points, from the frame's named size if any. */
export const pageSizeOf = (
  frame: BoardItem
): { height: number; width: number } => {
  if (groupFromTitle(frame.body) === "Print") {
    const spec = printSpecFor(frame);
    return {
      height: spec.heightIn * POINTS_PER_INCH,
      width: spec.widthIn * POINTS_PER_INCH,
    };
  }
  const width = exportWidthFor(frame) * 0.75;
  return { height: (width * frame.height) / frame.width, width };
};

export const framesPdf = async (
  items: BoardItem[],
  onProgress: (done: number, total: number) => void,
  density = 2
): Promise<{ failed: string[]; pdf: Blob | null }> => {
  const frames = downloadableFrames(items);
  const pages: PdfPage[] = [];
  const failed: string[] = [];
  for (const [i, frame] of frames.entries()) {
    onProgress(i, frames.length);
    try {
      // biome-ignore lint/performance/noAwaitInLoops: one full canvas at a time, for memory
      const page = await jpegPage(await renderFrameAt(frame, items, density));
      pages.push({ ...page, size: pageSizeOf(frame) });
    } catch {
      failed.push(frame.body?.trim() || `Frame ${i + 1}`);
    }
  }
  return { failed, pdf: pages.length > 0 ? slidesPdf(pages) : null };
};
