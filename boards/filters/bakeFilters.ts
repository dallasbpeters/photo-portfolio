import type { BoardItem } from "../../types";
import { currentImageUrl } from "../itemOutput";
import { filterLayerOf } from "./filterLayers";
import { defOf } from "./filterLibrary";
import { filterOf } from "./filterModel";
import { flattenFilter } from "./filterRender";

/**
 * Layers with their live filters drawn into their pictures, for a frame
 * drawn to a file (its render on the board, an export): each filtered
 * picture is rendered once and shown in place of its source. The layers
 * themselves are not changed; the stills are object URLs, released by the
 * caller with `release` once it has drawn them.
 */
/** A filtered picture cut to a filter layer's box: the part it covers. */
const cutToLayer = async (blob: Blob, layer: BoardItem): Promise<Blob> => {
  const link = filterLayerOf(layer.config);
  const whole =
    !link ||
    (link.box.x === 0 &&
      link.box.y === 0 &&
      link.box.w === layer.width &&
      link.box.h === layer.height);
  if (whole) {
    return blob;
  }
  const bitmap = await createImageBitmap(blob);
  const sx = bitmap.width / Math.max(1, link.box.w);
  const sy = bitmap.height / Math.max(1, link.box.h);
  const w = Math.max(1, Math.round(layer.width * sx));
  const h = Math.max(1, Math.round(layer.height * sy));
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return blob;
  }
  ctx.drawImage(bitmap, link.box.x * sx, link.box.y * sy);
  bitmap.close();
  return await canvas.convertToBlob({ type: "image/png" });
};

export const bakeFilters = async (
  layers: BoardItem[]
): Promise<{ layers: BoardItem[]; release: () => void }> => {
  const made: string[] = [];
  const baked = await Promise.all(
    layers.map(async (layer) => {
      const filter = filterOf(layer.config);
      const def = filter ? defOf(filter) : null;
      const url = currentImageUrl(layer);
      if (!(filter && def && url)) {
        return layer;
      }
      try {
        const still = URL.createObjectURL(
          await cutToLayer(await flattenFilter(def, filter, url), layer)
        );
        made.push(still);
        return {
          ...layer,
          imageUrl: still,
          result: null,
          thumbUrl: still,
        };
      } catch {
        // Drawn without its filter rather than not at all.
        return layer;
      }
    })
  );
  return {
    layers: baked,
    release: () => {
      for (const url of made) {
        URL.revokeObjectURL(url);
      }
    },
  };
};
