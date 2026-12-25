import type { BoardItem } from "../../types";
import { layerOpacity } from "../creative/layerOpacity";
import { currentImageUrl } from "../itemOutput";
import { filterLayerOf } from "./filterLayers";
import { defOf } from "./filterLibrary";
import { filterOf } from "./filterModel";
import { flattenFilter } from "./filterRender";

/**
 * A filter layer drawn into its picture, as one new picture: the picture as
 * it is, and over it the filtered picture, only where the layer covers it,
 * as strong as the filter's mix and the layer's opacity. What Flatten keeps
 * when it is pressed on a layer.
 */

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The picture couldn't be read"));
    img.src = src;
  });

export const flattenLayer = async (
  picture: BoardItem,
  layer: BoardItem
): Promise<Blob> => {
  const url = currentImageUrl(picture);
  const filter = filterOf(layer.config);
  const def = filter ? defOf(filter) : null;
  const link = filterLayerOf(layer.config);
  if (!(url && filter && def && link)) {
    throw new Error("Nothing to flatten");
  }
  const source = await loadImage(url);
  const filtered = URL.createObjectURL(await flattenFilter(def, filter, url));
  try {
    const top = await loadImage(filtered);
    const canvas = document.createElement("canvas");
    canvas.width = source.naturalWidth;
    canvas.height = source.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("No canvas to draw on");
    }
    ctx.drawImage(source, 0, 0);
    // The layer's box in the picture's own pixels.
    const sx = canvas.width / Math.max(1, link.box.w);
    const sy = canvas.height / Math.max(1, link.box.h);
    const cut = {
      h: layer.height * sy,
      w: layer.width * sx,
      x: -link.box.x * sx,
      y: -link.box.y * sy,
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(cut.x, cut.y, cut.w, cut.h);
    ctx.clip();
    ctx.globalAlpha = (filter.mix ?? 1) * layerOpacity(layer);
    ctx.drawImage(top, 0, 0, canvas.width, canvas.height);
    ctx.restore();
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("Couldn't draw it")),
        "image/png"
      )
    );
  } finally {
    URL.revokeObjectURL(filtered);
  }
};
