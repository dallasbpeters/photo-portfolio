import { frameFillOf } from "../../config/frameFill";
import type { BoardItem } from "../../types";
import { isDrawingConfig, isTransparent } from "../drawing/drawing";

/**
 * The frame editor's Background colour is the frame's own (config.fill,
 * config/frameFill.ts). A plain background rectangle from before (only a
 * colour) is folded into it and removed. One with a picture, border,
 * corners, see-through, shadow or filter stays, and takes the colour.
 */

/** A background rectangle with nothing but a colour. */
export const isPlainBackground = (background: BoardItem): boolean => {
  const { config, rotation } = background;
  if (!isDrawingConfig(config)) {
    return false;
  }
  const c = config as unknown as Record<string, unknown>;
  const noBorder =
    !c.strokeWidth || isTransparent(String(c.stroke ?? "#00000000"));
  return (
    !(c.fillImage || c.radius || c.shadow || c.filter || c.component) &&
    noBorder &&
    (c.opacity === undefined || c.opacity === 1) &&
    !rotation
  );
};

/** The board with the frame's background set to this colour. */
export const withBackground = (
  items: BoardItem[],
  frame: BoardItem,
  background: BoardItem | null,
  fill: string
): BoardItem[] => {
  if (background && !isPlainBackground(background)) {
    return items.map((item) =>
      item.id === background.id && isDrawingConfig(item.config)
        ? {
            ...item,
            config: { ...item.config, fill } as unknown as Record<
              string,
              unknown
            >,
          }
        : item
    );
  }
  return items.flatMap((item) => {
    if (item.id === background?.id) {
      return [];
    }
    return item.id === frame.id
      ? [{ ...item, config: { ...(item.config ?? {}), fill } }]
      : [item];
  });
};

/** The colour the Background control shows: the frame's, else the old rectangle's, else none. */
export const backgroundColorOf = (
  frame: BoardItem,
  background: BoardItem | null
): string =>
  frameFillOf(frame) ??
  (background && isDrawingConfig(background.config)
    ? (background.config.fill ?? "#00000000")
    : "#00000000");
