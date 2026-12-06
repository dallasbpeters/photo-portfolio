import { frameKeyOf } from "../boards/io/frameRenderKey";
import { portfolioService } from "../services/portfolioService";
import type { BoardItem, BoardWire } from "../types";

/**
 * A canvas frame as a page picture: drawn as the board shows it, kept as
 * our own file, and marked with where it came from. A picture, not a live
 * frame, because a published page is public and the board is not; the
 * marks let the Pages editor draw it again when the frame changes
 * (useFrameFollow.ts).
 */

export interface FrameImageAttrs {
  alt: string;
  frameBoard: string;
  frameId: string;
  frameKey: string;
  src: string;
}

/** The frame drawn now, uploaded, with the marks the page keeps. */
export const drawFrameImage = async (
  boardId: string,
  frame: BoardItem,
  items: BoardItem[],
  wires: BoardWire[]
): Promise<FrameImageAttrs> => {
  const { renderFrameAsSeen } = await import(
    "../boards/studio/mockup/mockupSource"
  );
  const { png } = await renderFrameAsSeen(frame, items, wires);
  const name = frame.body || "Frame";
  const { url } = await portfolioService.uploadImageFile(
    new File([png], `${name}.png`, { type: "image/png" }),
    undefined,
    "pages/frames"
  );
  return {
    alt: name,
    frameBoard: boardId,
    frameId: frame.id,
    frameKey: frameKeyOf(frame, items),
    src: url,
  };
};
