import {
  AD_SIZES,
  type AdSize,
  DEFAULT_UNITS_PER_PX,
  groupFromTitle,
  sizeFromTitle,
  sizeOfTitle,
} from "../../config/adLayout";
import type { BoardItem } from "../../types";
import { resizeFrame } from "../io/adFrames";

/**
 * The document size in the frame editor: the sizes a design can be set to,
 * and the change that sets one. The layers are laid out again inside the
 * new size (io/adFrames.ts), the same as Ad sizes on the canvas.
 */

/** The value that turns the document a quarter: width and height swapped. */
export const TURN = "turn";

/** The size the frame is now, in pixels: from its title, else its box. */
export const currentSizeOf = (frame: BoardItem): { h: number; w: number } =>
  sizeFromTitle(frame.body) ?? {
    h: Math.round(frame.height / DEFAULT_UNITS_PER_PX),
    w: Math.round(frame.width / DEFAULT_UNITS_PER_PX),
  };

/** The listed size the frame is, or null when it is none of them. */
export const currentChoiceOf = (frame: BoardItem): AdSize | null => {
  const named = sizeOfTitle(frame.body);
  if (named) {
    return named;
  }
  const { h, w } = currentSizeOf(frame);
  return AD_SIZES.find((size) => size.w === w && size.h === h) ?? null;
};

/** The sizes by group, the frame's own group first (Print for a print). */
export const sizeGroupsFor = (
  frame: BoardItem
): { group: string; sizes: AdSize[] }[] => {
  const own = currentChoiceOf(frame)?.group ?? groupFromTitle(frame.body);
  const groups = [...new Set(AD_SIZES.map((size) => size.group))];
  const ordered = own
    ? [own, ...groups.filter((group) => group !== own)]
    : groups;
  return ordered.map((group) => ({
    group,
    sizes: AD_SIZES.filter((size) => size.group === group),
  }));
};

/** The frame's size turned a quarter: the listed one if there is one. */
export const turnedSizeOf = (frame: BoardItem): AdSize => {
  const { h, w } = currentSizeOf(frame);
  const group = currentChoiceOf(frame)?.group ?? groupFromTitle(frame.body);
  const listed = AD_SIZES.find(
    (size) => size.w === h && size.h === w && (!group || size.group === group)
  );
  return (
    listed ?? {
      group: group || "Custom",
      h: w,
      id: TURN,
      label: "Custom",
      w: h,
    }
  );
};

/**
 * The board with the frame at the size `choice` names (a size id or TURN),
 * its layers laid out again; null when nothing changes.
 */
export const resizeDocument = (
  items: BoardItem[],
  frame: BoardItem,
  choice: string
): { items: BoardItem[]; size: AdSize } | null => {
  const size =
    choice === TURN
      ? turnedSizeOf(frame)
      : AD_SIZES.find((candidate) => candidate.id === choice);
  if (!size) {
    return null;
  }
  const now = currentSizeOf(frame);
  if (size.w === now.w && size.h === now.h) {
    return null;
  }
  const next = resizeFrame(items, frame.id, size);
  return next ? { items: next, size } : null;
};
