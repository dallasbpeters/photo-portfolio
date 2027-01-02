import type { SafeZone } from "../../../../config/socialSizes";
import type { Box } from "../../../creative/creativeModel";

/**
 * Where a cover's words may go. A theme is laid out on a stage: the part of
 * the frame that no network crops or covers. What touches the edge of the
 * stage is then drawn on to the edge of the frame, so a story still fills the
 * phone and its words stay clear of the buttons.
 */
export interface Stage {
  height: number;
  /** How far the frame goes on past each edge of the stage. */
  past: { bottom: number; left: number; right: number; top: number };
  width: number;
}

/**
 * The smallest type on a screen, and running text's, in pixels. On a tiny
 * picture it is a share of the cover instead, or a profile photo's words
 * would run into each other.
 */
export const LEAST = { share: 0.033, size: 8 };
export const LEAST_TEXT = { share: 0.0413, size: 10 };

/** The smallest type on a cover, by its short side. */
export const leastOf = (
  { share, size }: typeof LEAST,
  short: number
): number => Math.min(size, short * share);

/** What is left of a square outside the circle it is shown in, at a side. */
const ROUND = (1 - Math.SQRT1_2) / 2;
/** A layout's own margin, which counts toward the safe area. */
const MARGIN = 0.036;
/** Closer than this to an edge is on it. */
const TOUCHES = 1.5;

export const stageOf = (
  { height, width }: { height: number; width: number },
  safe?: SafeZone
): Stage => {
  const around = safe?.round ? Math.min(height, width) * ROUND : 0;
  const { bottom, left, right, top } = safe?.inset ?? {
    bottom: around,
    left: around,
    right: around,
    top: around,
  };
  const own = Math.min(height - top - bottom, width - left - right) * MARGIN;
  const past = {
    bottom: Math.max(0, bottom - own),
    left: Math.max(0, left - own),
    right: Math.max(0, right - own),
    top: Math.max(0, top - own),
  };
  return {
    height: height - past.top - past.bottom,
    past,
    width: width - past.left - past.right,
  };
};

/** A box on the stage, taken on to the frame's edge where it is on its own. */
export const bleed = (box: Box, { height, past, width }: Stage): Box => {
  const near = (a: number, b: number) => Math.abs(a - b) < TOUCHES;
  const [right, foot] = [box.x + box.width, box.y + box.height];
  const x = near(box.x, 0) ? -past.left : box.x;
  const y = near(box.y, 0) ? -past.top : box.y;
  return {
    height: Math.round((near(foot, height) ? height + past.bottom : foot) - y),
    width: Math.round((near(right, width) ? width + past.right : right) - x),
    x,
    y,
  };
};
