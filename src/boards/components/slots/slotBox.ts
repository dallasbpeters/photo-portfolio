import type { BoardItem } from "../../../types";

/** Where a slot sits inside its node, in the node's own pixels. */
export interface SlotBox {
  height: number;
  left: number;
  top: number;
  width: number;
}

/** A drawn layer's box, from the node's top-left. */
export const slotBoxOf = (item: BoardItem, layer: BoardItem): SlotBox => ({
  height: layer.height,
  left: layer.x - item.x,
  top: layer.y - item.y,
  width: layer.width,
});

const BOARD_UPLOADS = "boards/uploads";

/** A file kept, as the address a slot holds. */
export const uploadSlotFile = async (file: File): Promise<string> => {
  // Loaded when first used: the upload client pulls in the API layer, which a
  // board that only draws nodes has no need of.
  const { portfolioService } = await import(
    "../../../services/portfolioService"
  );
  return (
    await portfolioService.uploadImageFile(file, undefined, BOARD_UPLOADS)
  ).url;
};
