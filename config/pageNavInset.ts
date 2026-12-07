import { stepsOf } from "./conceptSteps.js";
import { type PageDesign, pageElementBox } from "./pageDesign.js";

/**
 * How far a page's sections stand in from the left to clear a side nav: a
 * panel docked on the page's left edge, at desktop width, as a share of the
 * page's width (CSS %, so it holds at any zoom and on the live page). Null
 * with no such panel. A panel that slides in over the page takes no room.
 */

/** A panel this close to the left edge is docked there. */
const DOCKED_WITHIN = 24;
/** Wider than this share of the page, it is content, not a nav. */
const MAX_SHARE = 0.4;
/** Narrower pages lay a nav over the page, not beside it. */
const MIN_PAGE_WIDTH = 1024;

export const navInsetOf = (page: PageDesign): string | null => {
  if (page.width < MIN_PAGE_WIDTH) {
    return null;
  }
  const elements = stepsOf(page.concept)[0]?.elements ?? [];
  let right = 0;
  for (const [i, el] of elements.entries()) {
    if (el.kind !== "panel" || el.slideFrom) {
      continue;
    }
    const box = pageElementBox(page, el, i);
    if (box.x <= DOCKED_WITHIN && box.width <= page.width * MAX_SHARE) {
      right = Math.max(right, box.x + box.width);
    }
  }
  return right > 0 ? `${((right / page.width) * 100).toFixed(3)}%` : null;
};
