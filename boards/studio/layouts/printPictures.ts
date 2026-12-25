import type { StudioParam, StudioSection, StudioValues } from "../types";
import { imageRatio } from "./layoutControls";
import { photo } from "./layoutKit";
import type { LayoutKit } from "./layoutTool";
import { movedSvg } from "./printBlocks";

/**
 * Pictures the studio places on a card or a letterhead: any picture from the
 * brand kit, its library collection or the other collections, on top of the
 * layout. Each is a part of its own, sized and moved (or dragged on the
 * preview) like the name or the logo. On the canvas each becomes a picture
 * layer at its own address.
 */

export const PICTURE_BLOCKS = ["Picture1", "Picture2", "Picture3"] as const;
export type PictureBlock = (typeof PICTURE_BLOCKS)[number];

/** The setting that holds a placed picture's address. */
export const pictureKey = (block: PictureBlock): string => `print${block}Url`;

/** Each placed picture's address, in order; null where none is placed. */
export const pictureUrlsOf = (v: StudioValues): (string | null)[] =>
  PICTURE_BLOCKS.map((block) => {
    const url = v[pictureKey(block)];
    return typeof url === "string" && url.trim() ? url.trim() : null;
  });

const START_SIZE = 40;
const MIN_SIZE = 5;
const MAX_SIZE = 100;

/** A picture's height, as a percent of the page's. */
const sizeOf = (v: StudioValues, block: PictureBlock): number => {
  const value = v[`print${block}Size`];
  const n = Number(value);
  const size =
    value === "" || value === null || !Number.isFinite(n) ? START_SIZE : n;
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, size));
};

/**
 * The placed pictures, drawn over the page. Each starts in the middle, at
 * its own shape, and goes where it was moved. Its decoded picture is in
 * the kit's photos at slot 1, 2 or 3 (contextFor's images), once loaded.
 */
export const placedPictures = (k: LayoutKit): string => {
  const urls = pictureUrlsOf(k.v);
  return PICTURE_BLOCKS.map((block, i) => {
    const url = urls[i];
    if (!url) {
      return "";
    }
    const slot = i + 1;
    const picture = k.photos.find((p) => p.slot === slot)?.picture ?? null;
    const ratio = picture ? imageRatio(picture) : 1;
    let h = (k.H * sizeOf(k.v, block)) / 100;
    let w = h * ratio;
    if (w > k.W) {
      w = k.W;
      h = w / ratio;
    }
    const box = { h, w, x: (k.W - w) / 2, y: (k.H - h) / 2 };
    return movedSvg(k, block, () =>
      photo(picture, box, "none", "rect", 0, "contain", slot, url)
    );
  }).join("");
};

const PRINT_IDS = new Set([
  "business-card",
  "business-card-back",
  "letterhead",
]);

const sectionOf = (block: PictureBlock) => `print-${block.toLowerCase()}`;

const placed =
  (block: PictureBlock) =>
  (v: StudioValues): boolean =>
    PRINT_IDS.has(String(v.layout)) && Boolean(v[pictureKey(block)]);

const range = (
  key: string,
  label: string,
  [start, min, max, step]: [number, number, number, number],
  block: PictureBlock
): StudioParam => ({
  default: start,
  key,
  label,
  max,
  min,
  section: sectionOf(block),
  step,
  type: "range",
  when: placed(block),
});

/** Each placed picture's size and place, shown once it is placed. */
export const PRINT_PICTURE_PARAMS: StudioParam[] = PICTURE_BLOCKS.flatMap(
  (block) => [
    range(
      `print${block}Size`,
      "Size (% of the page's height)",
      [START_SIZE, MIN_SIZE, MAX_SIZE, 1],
      block
    ),
    range(`print${block}X`, "Move across", [0, -80, 80, 0.5], block),
    range(`print${block}Y`, "Move up or down", [0, -80, 80, 0.5], block),
  ]
);

export const PRINT_PICTURE_SECTIONS: StudioSection[] = PICTURE_BLOCKS.map(
  (block, i) => ({
    id: sectionOf(block),
    open: false,
    title: `Picture ${i + 1}`,
  })
);
