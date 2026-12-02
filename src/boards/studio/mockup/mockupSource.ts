import { toast } from "sonner";
import { pageDesignOf } from "../../../../config/pageDesign.js";
import type { BoardItem, BoardWire } from "../../../types";
import {
  exportWidthFor,
  loadImage,
  renderCreative,
} from "../../creative/exportPng";
import { withTextGhosts } from "../../creative/textGhosts";
import { renderFrameBlob } from "../../io/frameRender";
import { frameShows } from "../../io/frameShows";
import { currentImageUrl } from "../../itemOutput";
import { imageOf } from "../../tools/itemContext";

/**
 * The picture a board item puts on a mockup: a picture's own, or a frame
 * drawn as it looks on the board now.
 *
 * The board shows more inside a frame than its own layers: frames inside
 * it with their layers, a node's picture, a live shader. A mockup is the
 * frame as it is seen, so all of those are drawn too (io/frameShows.ts).
 */

/** Longest side a frame is drawn at for a mockup: a screen, not a print. */
const MAX_WIDTH = 2048;

/** A layer's name for a message: its label, else its file name. */
const nameOf = (layer: BoardItem, url: string): string =>
  layer.body?.trim() ||
  decodeURIComponent(url.split("?")[0]?.split("/").pop() ?? "") ||
  "a picture";

/**
 * The layers whose pictures cannot be drawn. The export leaves them out, as
 * the board shows a broken picture; here they are named, so a mockup missing
 * its logo says why rather than looking finished.
 */
const unreadable = async (layers: BoardItem[]): Promise<string[]> => {
  const checked = await Promise.all(
    layers.map(async (layer) => {
      const url = currentImageUrl(layer);
      if (!url) {
        return null;
      }
      try {
        await loadImage(url);
        return null;
      } catch {
        return nameOf(layer, url);
      }
    })
  );
  return checked.filter((name): name is string => name !== null);
};

/** The frame as it looks on the board, as a PNG, and what it had to leave out. */
export const renderFrameAsSeen = async (
  frame: BoardItem,
  items: BoardItem[],
  wires: BoardWire[] = []
): Promise<{ missing: string[]; png: Blob }> => {
  if (pageDesignOf(frame.config)) {
    return { missing: [], png: await renderFrameBlob(frame, items) };
  }
  const { layers, release } = await frameShows(frame, items, wires);
  try {
    const width = Math.min(exportWidthFor(frame), MAX_WIDTH);
    const [png, missing] = await Promise.all([
      withTextGhosts(layers, (textElementFor) =>
        renderCreative(frame, layers, width, textElementFor)
      ),
      unreadable(layers),
    ]);
    return { missing, png };
  } finally {
    release();
  }
};

/**
 * A board item's picture for a mockup, and the names of any pictures in it
 * that could not be drawn.
 */
export const mockupPictureOf = async (
  item: BoardItem,
  items: BoardItem[],
  wires: BoardWire[] = []
): Promise<{ missing: string[]; url: string | null }> => {
  if (item.kind === "frame") {
    const { missing, png } = await renderFrameAsSeen(item, items, wires);
    return { missing, url: URL.createObjectURL(png) };
  }
  return { missing: [], url: imageOf(item) };
};

/** Says which pictures a frame's mockup had to leave out, when any. */
export const warnMissing = (missing: string[]): void => {
  if (missing.length > 0) {
    toast.warning(`Not in the mockup: ${missing.join(", ")}`, {
      description:
        "The picture could not be loaded: its site may not allow copying, or the file is gone. Upload a copy to the board.",
    });
  }
};
