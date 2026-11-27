import { type AdSize, sizeOfTitle } from "../../../config/adLayout";
import { SOCIAL_SIZES } from "../../../config/socialSizes";
import type { ZipFile } from "../../lib/zip";
import type { BoardItem } from "../../types";
import { copyFrameAtSizes } from "./adFrames";
import { renderFrameAt } from "./frameRender";

/**
 * A social pack: one design, drawn at every platform size, in one zip a
 * client can hand straight to whoever posts it. Each file is the platform's
 * exact pixel size and is named for where it goes
 * ("instagram/post-square-1080x1080.png"), so nobody has to work out which
 * file is which.
 *
 * The sized copies are laid out the same way "Make every size" lays them out
 * on the board (copyFrameAtSizes), but here they are drawn and thrown away:
 * the board is not changed.
 */

/** Every social size: a pack is for every platform the client posts on. */
export const SOCIAL_PACK: string[] = SOCIAL_SIZES.map((s) => s.id);

const SLUG_RUN = /[^a-z0-9]+/g;
const EDGE_HYPHENS = /^-+|-+$/g;

const slugOf = (text: string): string =>
  text
    .toLowerCase()
    .replace(SLUG_RUN, "-")
    .replace(EDGE_HYPHENS, "")
    .slice(0, 60);

/** "instagram/post-square-1080x1080.png": where it goes, then its size. */
export const packFileName = (size: AdSize): string =>
  `${slugOf(size.group) || "other"}/${slugOf(size.label) || "design"}-${size.w}x${size.h}.png`;

/**
 * The pack's sizes for a frame: the set, less the size the frame already is
 * (the pack draws the frame itself for that one). Only that size: a square
 * Instagram post still gets its square Facebook, LinkedIn and X siblings.
 */
export const packSizesFor = (
  frame: BoardItem,
  sizes: AdSize[],
  ids: string[] = SOCIAL_PACK
): AdSize[] => {
  const own = sizeOfTitle(frame.body);
  return sizes.filter((s) => ids.includes(s.id) && s.id !== own?.id);
};

/** A drawn size: a zip entry that also knows which size it is. */
export interface PackDrawing extends ZipFile {
  sizeId: string;
}

export interface PackEntry {
  frame: BoardItem;
  name: string;
  size: AdSize;
}

/**
 * What goes in the pack: the frame itself (when it has a known size), then a
 * copy at each size, with the items the copies need to be drawn.
 */
export const socialPackPlan = (
  items: BoardItem[],
  frameId: string,
  sizes: AdSize[]
): { entries: PackEntry[]; items: BoardItem[] } | null => {
  const frame = items.find((item) => item.id === frameId);
  if (frame?.kind !== "frame") {
    return null;
  }
  const out = copyFrameAtSizes(items, frameId, sizes);
  const all = out ? [...items, ...out.added] : items;
  const entries: PackEntry[] = [];
  const own = sizeOfTitle(frame.body);
  if (own) {
    entries.push({ frame, name: packFileName(own), size: own });
  }
  for (const [i, id] of (out?.frameIds ?? []).entries()) {
    const copy = all.find((item) => item.id === id);
    const size = sizes[i];
    if (copy && size) {
      entries.push({ frame: copy, name: packFileName(size), size });
    }
  }
  return { entries, items: all };
};

/**
 * The picture at exactly `size`. A copy's box on the canvas is rounded to
 * whole units, so its drawing can come out a pixel off (LinkedIn's 627 tall
 * drew 628); a platform asking for 1200×627 gets 1200×627.
 */
const atExactSize = async (png: Blob, size: AdSize): Promise<Blob> => {
  const bitmap = await createImageBitmap(png);
  if (bitmap.width === size.w && bitmap.height === size.h) {
    bitmap.close();
    return png;
  }
  const canvas = new OffscreenCanvas(size.w, size.h);
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("No canvas to size the picture on");
  }
  context.drawImage(bitmap, 0, 0, size.w, size.h);
  bitmap.close();
  return await canvas.convertToBlob({ type: "image/png" });
};

/** Draws one entry: density 1 is the platform's width, then exact. */
const drawEntry = async (
  frame: BoardItem,
  items: BoardItem[],
  size: AdSize
): Promise<Blob> => atExactSize(await renderFrameAt(frame, items, 1), size);

/**
 * The pack's files, drawn one at a time (each is a full canvas) at the
 * platform's exact pixel size. A size that fails is named in `failed`.
 */
export const socialPackFiles = async (
  items: BoardItem[],
  frameId: string,
  sizes: AdSize[],
  onProgress: (done: number, total: number) => void,
  draw: typeof drawEntry = drawEntry
): Promise<{ failed: string[]; files: PackDrawing[] }> => {
  const plan = socialPackPlan(items, frameId, sizes);
  if (!plan) {
    return { failed: [], files: [] };
  }
  const files: PackDrawing[] = [];
  const failed: string[] = [];
  const total = plan.entries.length;
  for (const [i, entry] of plan.entries.entries()) {
    onProgress(i, total);
    try {
      // biome-ignore lint/performance/noAwaitInLoops: one full canvas at a time
      const png = await draw(entry.frame, plan.items, entry.size);
      files.push({
        bytes: new Uint8Array(await png.arrayBuffer()),
        name: entry.name,
        sizeId: entry.size.id,
      });
    } catch {
      failed.push(entry.name);
    }
  }
  onProgress(total, total);
  return { failed, files };
};
