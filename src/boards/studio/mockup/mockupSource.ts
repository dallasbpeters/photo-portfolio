import type { BoardItem } from "../../../types";
import { renderFrameBlob } from "../../io/frameRender";
import { imageOf } from "../../tools/itemContext";

/**
 * The picture a board item puts on a mockup: a picture's own, or a frame
 * drawn as it looks now. A frame's stored render can be out of date or
 * missing (it is only kept for frames wired into nodes), so it is drawn
 * fresh, as a local URL.
 */
export const mockupPictureOf = async (
  item: BoardItem,
  items: BoardItem[]
): Promise<string | null> => {
  if (item.kind === "frame") {
    const png = await renderFrameBlob(item, items);
    return URL.createObjectURL(png);
  }
  return imageOf(item);
};
