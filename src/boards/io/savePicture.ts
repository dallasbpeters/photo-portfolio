import type { BoardItem } from "../../types";
import { defOf } from "../filters/filterLibrary";
import { filterOf } from "../filters/filterModel";
import { flattenFilter } from "../filters/filterRender";
import { downloadBlob, downloadImage } from "./downloadImage";
import type { SaveTarget } from "./saveTarget";

/**
 * Saves a picture as it looks on the board, filter included.
 *
 * A filter is drawn over the picture on screen and stored only as settings in
 * the item's config, so the file at the picture's URL never has it. Saving that
 * URL gave back the unfiltered photo. When the item has a filter, the picture is
 * drawn with it first (the same render a frame export uses) and those bytes are
 * saved instead. A clip has no filter to draw, so it is saved as it is.
 */
export const savePicture = async (
  item: BoardItem | null,
  target: SaveTarget
): Promise<void> => {
  const filter = target.noun === "picture" ? filterOf(item?.config) : null;
  const def = filter ? defOf(filter) : null;
  if (filter && def) {
    try {
      downloadBlob(await flattenFilter(def, filter, target.url), target.label);
      return;
    } catch {
      // Saved without its filter rather than not at all, as bakeFilters does.
    }
  }
  await downloadImage(target.url, target.label);
};
