import { useMemo } from "react";
import { pictureUrlsOf } from "../../boards/studio/layouts/printPictures";
import { useBrandPicture } from "../../boards/studio/useBrandPicture";
import type { SideValues } from "../../config/clientBrand";

/**
 * The pictures placed on a side (printPictures.ts), decoded for drawing, in
 * order; null where none is placed or one is still loading.
 */
export const useSidePictures = (
  values: SideValues
): (HTMLImageElement | null)[] => {
  const [one, two, three] = pictureUrlsOf(values);
  const first = useBrandPicture(one ?? null).image;
  const second = useBrandPicture(two ?? null).image;
  const third = useBrandPicture(three ?? null).image;
  return useMemo(() => [first, second, third], [first, second, third]);
};
