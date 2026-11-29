import type { BoardItem } from "../../../types";

/** Where a slot sits inside its node, in the node's own pixels. */
export interface SlotBox {
  height: number | string;
  left: number | string;
  top: number | string;
  width: number | string;
}

/** A slot filling the block it sits in: a styled node's body. */
export const FILL: SlotBox = { height: "100%", left: 0, top: 0, width: "100%" };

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
