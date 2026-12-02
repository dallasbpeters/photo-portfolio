import { withinFrame } from "../../../config/graph.js";
import type { BoardItem, BoardWire } from "../../types";
import { wiredImageFor } from "../canvas/wiredPreviews";
import { layersOf } from "../creative/creativeModel";
import { outputImageOf } from "../itemOutput";
import { isShaderConfig } from "../shaders/shaderConfig";

/**
 * What a frame shows on the board, as layers to draw.
 *
 * A frame's own layers (creativeModel.layersOf) stop at the frames inside it:
 * the innermost frame owns what sits on it. The board draws all of it, so a
 * frame saved as a picture, a mockup, or a PDF page must too, or a design
 * built from nested frames downloads with holes where those frames were.
 */

/** Longest side a shader is drawn at: browsers refuse far larger canvases. */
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
  // Loaded only when a frame holds a shader: the WebGL stack is heavy, and
  // most downloads have none.
  const { renderShaderStack } = await import("../canvas/renderShaderStack");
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
