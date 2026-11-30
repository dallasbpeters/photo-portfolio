import { toast } from "sonner";
import { withinFrame } from "../../../../config/graph.js";
import { pageDesignOf } from "../../../../config/pageDesign.js";
import type { BoardItem, BoardWire } from "../../../types";
import { renderShaderStack } from "../../canvas/renderShaderStack";
import { wiredImageFor } from "../../canvas/wiredPreviews";
import { layersOf } from "../../creative/creativeModel";
import {
  exportWidthFor,
  loadImage,
  renderCreative,
} from "../../creative/exportPng";
import { withTextGhosts } from "../../creative/textGhosts";
import { renderFrameBlob } from "../../io/frameRender";
import { currentImageUrl, outputImageOf } from "../../itemOutput";
import { isShaderConfig } from "../../shaders/shaderConfig";
import { imageOf } from "../../tools/itemContext";

/**
 * The picture a board item puts on a mockup: a picture's own, or a frame
 * drawn as it looks on the board now.
 *
 * A frame's export (frameRender.ts) draws only the frame's own layers. The
 * board shows more inside it: frames inside the frame with their layers,
 * a node's picture, a live shader. A mockup is the frame as it is seen, so
 * all of those are drawn too, each where it sits and in its order.
 */

/** Longest side a frame is drawn at for a mockup: a screen, not a print. */
const MAX_WIDTH = 2048;
/** How much sharper than its board size a shader is drawn. */
const SHADER_DENSITY = 2;

/** The item drawn as a plain picture at `url`, where it sits. */
const asPicture = (item: BoardItem, url: string): BoardItem => ({
  ...item,
  config: null,
  imageUrl: url,
  kind: "photo",
  nodeType: null,
  result: null,
  thumbUrl: url,
});

/** A live shader drawn once, offscreen, at about its size on the board. */
const shaderPicture = async (
  item: BoardItem,
  items: BoardItem[],
  wires: BoardWire[]
): Promise<string | null> => {
  if (!isShaderConfig(item.config)) {
    return null;
  }
  const k = Math.min(
    SHADER_DENSITY,
    MAX_WIDTH / Math.max(item.width, item.height, 1)
  );
  const blob = await renderShaderStack(
    item.config,
    wiredImageFor(item.id, { items, wires }),
    {
      height: Math.max(1, Math.round(item.height * k)),
      width: Math.max(1, Math.round(item.width * k)),
    }
  );
  return URL.createObjectURL(blob);
};

/**
 * Everything the frame shows, back to front: its layers, the layers of the
 * frames inside it, and the pictures of the nodes and shaders it holds.
 * `release` lets go of the shaders' pictures once they are drawn.
 */
export const frameShows = async (
  frame: BoardItem,
  items: BoardItem[],
  wires: BoardWire[] = []
): Promise<{ layers: BoardItem[]; release: () => void }> => {
  const held = withinFrame(frame, items);
  const frames = [frame, ...held.filter((item) => item.kind === "frame")];
  const layers = frames.flatMap((f) => layersOf(f, items));
  const drawn = new Set(layers.map((layer) => layer.id));
  const local: string[] = [];
  const others = await Promise.all(
    held
      .filter((item) => item.kind !== "frame" && !drawn.has(item.id))
      .map(async (item) => {
        const url =
          item.kind === "shader"
            ? await shaderPicture(item, items, wires).catch(() => null)
            : outputImageOf(item, items);
        if (url?.startsWith("blob:")) {
          local.push(url);
        }
        return url ? asPicture(item, url) : null;
      })
  );
  return {
    layers: [
      ...layers,
      ...others.filter((item): item is BoardItem => item !== null),
    ].sort((a, b) => a.z - b.z),
    release: () => {
      for (const url of local) {
        URL.revokeObjectURL(url);
      }
    },
  };
};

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
