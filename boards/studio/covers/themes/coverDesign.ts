import { BLANK_ITEM } from "../../../../components/admin/boardEditor/placement";
import type { CoverColors } from "../../../../config/coverScene";
import type { SafeZone } from "../../../../config/socialSizes";
import { portfolioService } from "../../../../services/portfolioService";
import type { BoardItem } from "../../../../types";
import { renderCreative } from "../../../creative/exportPng";
import { withTextGhosts } from "../../../creative/textGhosts";
import { newItemId } from "../../../io/newItemId";
import type { CoverTheme, ThemeLayout } from "./coverTheme";
import { buildCover, COVER_THEMES, slotOf } from "./coverThemes";
import type { ThemeBrand } from "./themeBrand";
import type { CoverWords, SlotName } from "./themeSheet";

/**
 * A cover made of layers: its theme, its words and its picture. Kept with the
 * cover, so the words can be changed or the picture swapped without drawing
 * anything again.
 */
export interface CoverDesign {
  /** The four colors it was made in, for when it is laid out again. */
  colors?: CoverColors;
  /** Which of the theme's own drawings. */
  drawing: number;
  /** The frame and its layers, once they were changed by hand. */
  edited?: BoardItem[];
  /** The picture's address, where there is one. */
  image: string | null;
  layout: string;
  /** What was typed for it, to be typed on. */
  text: string;
  theme: string;
  tone: number;
  words: CoverWords;
}

/** A cover's size: one of config/adLayout.ts's, or one a model draws at. */
export interface Size {
  group?: string;
  h: number;
  safe?: SafeZone;
  w: number;
}

/** The smallest type that prints clearly: 6.5 points, at 300 dots an inch. */
const LEAST_PRINTED = 27;

/** What a theme has to know of a size to lay a cover out for it. */
export const shapeOf = (size: Size) => ({
  frame: { height: size.h, width: size.w },
  least: size.group === "Print" ? LEAST_PRINTED : 0,
  safe: size.safe,
});

export const themeById = (id: string | null): CoverTheme | null =>
  COVER_THEMES.find((theme) => theme.id === id) ?? null;

export const layoutIn = (theme: CoverTheme, id: string): ThemeLayout =>
  theme.layouts.find((layout) => layout.id === id) ??
  (theme.layouts[0] as ThemeLayout);

export const frameFor = ({ h, w }: Size): BoardItem =>
  ({
    ...BLANK_ITEM,
    body: "Cover",
    config: { designed: true },
    height: h,
    id: newItemId(),
    kind: "frame",
    width: w,
    x: 0,
    y: 0,
    z: 0,
  }) as BoardItem;

type Recipe = Pick<
  CoverDesign,
  "drawing" | "image" | "layout" | "theme" | "tone" | "words"
>;

/** The layers a design's recipe makes, for a cover this size. */
export const layersFor = (
  { drawing, image, layout, theme, tone, words }: Recipe,
  brand: ThemeBrand,
  size: Size
): BoardItem[] => {
  const own = themeById(theme);
  return own
    ? buildCover(own, layoutIn(own, layout), {
        ...brand,
        drawing,
        ...shapeOf(size),
        image,
        tone,
        words,
      })
    : [];
};

/** What a layout has room for, found by filling it in. */
export const slotsIn = (
  recipe: Recipe,
  brand: ThemeBrand,
  size: Size
): SlotName[] => {
  const full = layersFor(
    {
      ...recipe,
      image: "probe",
      words: { body: "Aa", headline: "Aa", label: "Aa" },
    },
    brand,
    size
  );
  return [...new Set(full.flatMap((item) => slotOf(item) ?? []))];
};

/** The shape of the space a layout has for its picture. */
export const pictureBox = (
  recipe: Recipe,
  brand: ThemeBrand,
  size: Size
): Size | null => {
  const box = layersFor({ ...recipe, image: "probe" }, brand, size).find(
    (item) => slotOf(item) === "image"
  );
  return box ? { h: box.height, w: box.width } : null;
};

/** The most pixels every browser will draw on: an iPhone stops here. */
const MOST_PIXELS = 4096 * 4096;

/** How large a frame is drawn as one file: its own size, but for a poster's. */
export const drawnAt = ({
  height,
  width,
}: {
  height: number;
  width: number;
}): Size => {
  const k = Math.min(1, Math.sqrt(MOST_PIXELS / (height * width)));
  return { h: Math.floor(height * k), w: Math.floor(width * k) };
};

/** A frame and its layers as one picture. */
export const pictureOf = (
  frame: BoardItem,
  layers: BoardItem[]
): Promise<Blob> =>
  withTextGhosts(layers, (textElementFor) =>
    renderCreative(frame, layers, drawnAt(frame).w, textElementFor)
  );

/** Stores a picture made here, and says where. */
export const storePicture = async (
  blob: Blob,
  name: string
): Promise<string> => {
  const { url } = await portfolioService.uploadImageFile(
    new File([blob], name, { type: blob.type || "image/png" }),
    undefined,
    "boards/uploads"
  );
  return url;
};

/** The same for two covers that look the same, whatever their layers' ids. */
export const lookOf = (layers: readonly BoardItem[]): string =>
  JSON.stringify(layers.map(({ id: _, ...layer }) => layer));
