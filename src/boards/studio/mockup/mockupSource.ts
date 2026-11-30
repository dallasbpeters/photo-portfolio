import { withinFrame } from "../../../../config/graph.js";
import { pageDesignOf } from "../../../../config/pageDesign.js";
import type { BoardItem, BoardWire } from "../../../types";
import { renderShaderStack } from "../../canvas/renderShaderStack";
import { wiredImageFor } from "../../canvas/wiredPreviews";
import { layersOf } from "../../creative/creativeModel";
import { exportWidthFor, renderCreative } from "../../creative/exportPng";
import { withTextGhosts } from "../../creative/textGhosts";
import { renderFrameBlob } from "../../io/frameRender";
import { outputImageOf } from "../../itemOutput";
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

/** The frame as it looks on the board, as a PNG. */
export const renderFrameAsSeen = async (
  frame: BoardItem,
  items: BoardItem[],
  wires: BoardWire[] = []
): Promise<Blob> => {
  if (pageDesignOf(frame.config)) {
    return await renderFrameBlob(frame, items);
  }
  const { layers, release } = await frameShows(frame, items, wires);
  try {
    const width = Math.min(exportWidthFor(frame), MAX_WIDTH);
    return await withTextGhosts(layers, (textElementFor) =>
      renderCreative(frame, layers, width, textElementFor)
    );
  } finally {
    release();
  }
};

export const mockupPictureOf = async (
  item: BoardItem,
  items: BoardItem[],
  wires: BoardWire[] = []
): Promise<string | null> => {
  if (item.kind === "frame") {
    return URL.createObjectURL(await renderFrameAsSeen(item, items, wires));
  }
  return imageOf(item);
};
