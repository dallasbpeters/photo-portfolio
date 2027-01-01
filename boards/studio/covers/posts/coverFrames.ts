import { relayout, sizeTitle } from "../../../../config/adLayout";
import type { CoverTemplate } from "../../../../config/coverTemplates";
import type { BoardItem } from "../../../../types";
import { newItemId } from "../../../io/newItemId";
import { addressOf } from "../coverFiles";
import type { MadeCover } from "../madeCovers";
import { frameFor, layersFor } from "../themes/coverDesign";
import type { ThemeBrand } from "../themes/themeBrand";

/**
 * A cover as a frame on a board, at any size: what a post is made from, and
 * what a print PDF is. One in a theme is laid out again for the size, and its
 * words stay words. A picture fills the frame, its middle kept.
 */
export interface CoverFrame {
  frame: BoardItem;
  layers: BoardItem[];
}

/** One size of a cover, where its picture has an address already. */
export const coverFrame = (
  cover: MadeCover,
  size: CoverTemplate,
  {
    brand,
    url,
  }: {
    brand: ThemeBrand | null;
    /** The cover's picture, or a pattern's once it is stored. */
    url: string;
  }
): CoverFrame => {
  const frame: BoardItem = { ...frameFor(size), body: sizeTitle(size) };
  const held = (items: BoardItem[]): BoardItem[] =>
    items.map((item) => ({
      ...item,
      // Held by the frame: a shape that runs past its edge is still on it.
      config: { ...item.config, frame: frame.id },
      id: newItemId(),
    }));
  const { design } = cover;
  const was = design?.edited?.find((item) => item.kind === "frame");
  if (design?.edited && was) {
    const layers = design.edited.filter((item) => item.id !== was.id);
    return {
      frame: { ...frame, config: { ...was.config, designed: true } },
      layers: held(relayout(was, frame, layers, {}, { maxFont: 4000 })),
    };
  }
  if (design && brand) {
    return { frame, layers: held(layersFor(design, brand, size)) };
  }
  const picture = {
    ...frame,
    body: cover.asked,
    config: null,
    id: newItemId(),
    imageUrl: url,
    kind: "reference",
    thumbUrl: url,
    z: 1,
  } as BoardItem;
  return { frame, layers: held([picture]) };
};

/** How much of a picture a size leaves out, from 0 to 1. None for a theme. */
export const cutOff = (
  cover: MadeCover,
  { h, w }: { h: number; w: number }
): number => {
  if (cover.design || cover.pattern) {
    return 0;
  }
  const change = (w * cover.height) / (h * cover.width);
  return 1 - Math.min(change, 1 / change);
};

/** The cover's picture, stored if it wasn't: a theme needs none. */
export const storedAddress = (cover: MadeCover): Promise<string> =>
  cover.design ? Promise.resolve(cover.url) : addressOf(cover);

/** Moves a frame and its layers to a place on a board. */
export const placedAt = (
  { frame, layers }: CoverFrame,
  x: number,
  y: number,
  z: number
): BoardItem[] => [
  { ...frame, x: frame.x + x, y: frame.y + y, z },
  ...layers.map((item) => ({
    ...item,
    x: item.x + x,
    y: item.y + y,
    z: z + 1 + item.z,
  })),
];
