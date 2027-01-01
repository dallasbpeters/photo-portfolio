import type { CoverModel } from "./coverModels.ts";
import type { CoverSize } from "./coverScene.ts";
import {
  cutTo,
  dotsNeeded,
  dotsPerInch,
  GPT_SHAPES,
  nearestShape,
  type Shape,
} from "./coverShapes.ts";

/**
 * Whether a picture is large enough for the print size picked. An SVG, a
 * pattern and everything a theme draws are shapes, and stay sharp at any
 * size; a picture made of pixels may not.
 */

/** About what Nano Banana draws at 2K, in pixels all told. */
const NANO_PIXELS = 4_200_000;

/** About how many pixels a model's picture has once it is cut to a size. */
const pixelsFor = (model: CoverModel, size: CoverSize): Shape => {
  if (model.id === "nano") {
    const h = Math.sqrt((NANO_PIXELS * size.h) / size.w);
    return { h: Math.round(h), w: Math.round((h * size.w) / size.h) };
  }
  return cutTo(nearestShape(GPT_SHAPES, size), size);
};

export interface PrintCheck {
  /** Dots an inch it prints at. */
  dots: number;
  sharp: boolean;
}

/** How a picture this many pixels prints at a size; null off paper. */
export const printCheck = (
  picture: Shape,
  size: Pick<CoverSize, "inches">
): PrintCheck | null => {
  if (!size.inches) {
    return null;
  }
  const dots = dotsPerInch(picture, size.inches);
  return { dots, sharp: dots >= dotsNeeded(size.inches) };
};

/** The same before it is drawn; null for a model that draws shapes. */
export const printForecast = (
  model: CoverModel,
  size: CoverSize
): PrintCheck | null =>
  model.format === "svg" ? null : printCheck(pixelsFor(model, size), size);
