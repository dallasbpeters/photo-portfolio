import { layersOf } from "../../boards/creative/creativeModel";
import { renderFrameAt } from "../../boards/io/frameRender";
import { jpegPage, type PdfPage, slidesPdf } from "../../boards/io/slidesPdf";
import { contrast } from "../../boards/studio/layouts/layoutKit";
import type { BrandKit } from "../../services/brandKitService";
import type { BoardItem } from "../../types";

/**
 * The brand guide's guideline pages: frames on a board (makeGuidePages.ts),
 * shown live and downloaded as one PDF, a page each, the print files at
 * their paper sizes.
 */

/** A guideline page, in pixels; printed at 96 dpi. */
export const PAGE = { h: 900, w: 1600 };

const HEX6 = /^#[\da-f]{6}$/i;
const BACKGROUND = /background|ground|canvas/i;
const POINTS = 72;

/** Dark when the kit's background colour is darker than mid. */
export const themeFor = (kit: BrandKit): "dark" | "light" => {
  const ground = kit.resolvedDoc.palette.find((p) =>
    BACKGROUND.test(`${p.role} ${p.name}`)
  )?.value;
  if (!(ground && HEX6.test(ground))) {
    return "light";
  }
  return contrast(ground, "#ffffff") > contrast(ground, "#000000")
    ? "dark"
    : "light";
};

/** Print sizes the pages come in, by their pixels at 300 dpi, in inches. */
const PAPER: Record<string, [number, number]> = {
  "1050x600": [3.5, 2],
  "2480x3508": [8.27, 11.69],
  "2550x3300": [8.5, 11],
};

const paperOf = (frame: BoardItem) =>
  PAPER[`${Math.round(frame.width)}x${Math.round(frame.height)}`];

/** A frame's printed size in points: its paper, or its pixels at 96 dpi. */
export const pointsOf = (
  frame: BoardItem
): { height: number; width: number } => {
  const paper = paperOf(frame);
  return paper
    ? { height: paper[1] * POINTS, width: paper[0] * POINTS }
    : { height: frame.height * 0.75, width: frame.width * 0.75 };
};

export interface LiveFrame {
  frame: BoardItem;
  items: BoardItem[];
}

export const layersFor = ({ frame, items }: LiveFrame) =>
  layersOf(frame, items);

/** Every page as one PDF, each drawn fresh from its frame. */
export const guidePdf = async (
  frames: LiveFrame[],
  onProgress?: (done: number, total: number) => void
): Promise<Blob> => {
  const pages: PdfPage[] = [];
  for (const [i, f] of frames.entries()) {
    onProgress?.(i, frames.length);
    // A print file is already 300 dpi; a guideline page is drawn twice over.
    const density = paperOf(f.frame) ? 1 : 2;
    // biome-ignore lint/performance/noAwaitInLoops: one full canvas at a time, for memory
    const page = await jpegPage(await renderFrameAt(f.frame, f.items, density));
    pages.push({ ...page, size: pointsOf(f.frame) });
  }
  return slidesPdf(pages);
};
