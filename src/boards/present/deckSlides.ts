import { withinFrame } from "../../../config/graph";
import type { BoardItem } from "../../types";
import { layersOf } from "../creative/creativeModel";
import { framesInReadingOrder, type Slide } from "./slides";

/**
 * A board as a brand's slide deck (config/clientBrand.ts): each frame that
 * isn't inside another is one slide, in reading order. Unlike a presented
 * board (slidesOf), no title card opens it: the first frame is the cover.
 */

/** The frames that are slides: not inside another, and not empty. */
export const deckFrames = (items: BoardItem[]): BoardItem[] => {
  const frames = items.filter((item) => item.kind === "frame");
  const nested = new Set(
    frames.flatMap((frame) =>
      withinFrame(frame, frames).map((inner) => inner.id)
    )
  );
  return framesInReadingOrder(
    frames.filter(
      (frame) => !nested.has(frame.id) && withinFrame(frame, items).length > 0
    )
  );
};

/** A frame's layers and those of the frames inside it, back to front. */
const allLayers = (frame: BoardItem, items: BoardItem[]): BoardItem[] =>
  [
    frame,
    ...withinFrame(frame, items).filter((item) => item.kind === "frame"),
  ].flatMap((one) => layersOf(one, items));

export const deckSlides = (items: BoardItem[]): Slide[] => {
  const frames = deckFrames(items);
  return frames.map((frame, at) => ({
    count: frames.length,
    frame,
    index: at + 1,
    kind: "frame",
    layers: allLayers(frame, items),
    title: frame.body?.trim() ?? "",
  }));
};
