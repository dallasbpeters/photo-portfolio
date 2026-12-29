import type { PrintFile } from "./printers.ts";

/** PDF units in an inch. */
export const POINTS_PER_INCH = 72;

/**
 * The trim in a print PDF's page, in points: centred, as the exporter lays
 * it out. A file with no size, or one bigger than its page, is the whole
 * page.
 */
export const trimRect = (
  page: { height: number; width: number },
  file: Pick<PrintFile, "heightIn" | "widthIn">
): { height: number; left: number; top: number; width: number } => {
  const width = (file.widthIn ?? 0) * POINTS_PER_INCH;
  const height = (file.heightIn ?? 0) * POINTS_PER_INCH;
  if (
    !(width > 0 && height > 0 && width <= page.width && height <= page.height)
  ) {
    return { height: page.height, left: 0, top: 0, width: page.width };
  }
  return {
    height,
    left: (page.width - width) / 2,
    top: (page.height - height) / 2,
    width,
  };
};
