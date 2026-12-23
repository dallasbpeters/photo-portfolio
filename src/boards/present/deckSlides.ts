import { withinFrame } from "../../../config/graph";
import type { BoardItem } from "../../types";
import { layersOf } from "../creative/creativeModel";
import { framesInReadingOrder, type Slide } from "./slides";

/**
 * A board as a brand's slide deck (config/clientBrand.ts): each frame that
 * isn't inside another is one slide, in reading order. Unlike a presented
 * board (slidesOf), no title card opens it: the first frame is the cover.
 */

export type CardSide = "back" | "front";

/** The side of a business card a frame was marked as on the canvas. */
export const cardSideOf = (frame: BoardItem): CardSide | null => {
  const side = frame.config?.cardSide;
  return side === "front" || side === "back" ? side : null;
};

/**
 * A card's two sides, once any frame is marked as one (FrameCardSide.tsx):
 * the marked front, else the first frame not marked as the back; then the
 * marked back, else the next frame. Other frames on the board are left out.
 */
const cardSides = (frames: BoardItem[]): BoardItem[] => {
  const front =
    frames.find((f) => cardSideOf(f) === "front") ??
    frames.find((f) => cardSideOf(f) !== "back");
  const back =
    frames.find((f) => f !== front && cardSideOf(f) === "back") ??
    frames.find((f) => f !== front && cardSideOf(f) === null);
  return [front, back].filter((f): f is BoardItem => f !== undefined);
};

/**
 * The frames that are slides: not inside another, and not empty. Where a
 * frame is marked as a card's front or back, only the card's two sides.
 */
export const deckFrames = (items: BoardItem[]): BoardItem[] => {
  const frames = items.filter((item) => item.kind === "frame");
  const nested = new Set(
    frames.flatMap((frame) =>
      withinFrame(frame, frames).map((inner) => inner.id)
    )
  );
  const slides = framesInReadingOrder(
    frames.filter(
      (frame) => !nested.has(frame.id) && withinFrame(frame, items).length > 0
    )
  );
  return slides.some((frame) => cardSideOf(frame) !== null)
    ? cardSides(slides)
    : slides;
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
