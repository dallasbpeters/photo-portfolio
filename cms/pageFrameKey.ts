import { frameKeyOf } from "../boards/io/frameRenderKey";
import type { BoardItem } from "../types";

/**
 * A page frame picture's fingerprint: the frame as it is (frameRenderKey.ts)
 * and how the picture was drawn. The drawing's part changes when the way
 * pictures are drawn does, so every page picture drawn the old way counts as
 * out of date and is drawn again by itself (useFrameFollow, usePageFrameSync).
 *
 * "hd": drawn at least twice the reading column's width (frameImage.ts).
 * Before it, pictures were drawn at the frame's board size and went soft.
 */
const DRAWING = "hd";

export const pageFrameKey = (frame: BoardItem, items: BoardItem[]): string =>
  `${frameKeyOf(frame, items)}.${DRAWING}`;
