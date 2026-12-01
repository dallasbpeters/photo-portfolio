import type { PageBox, PageDesign } from "./pageDesign.js";
import type { BreakpointOverride, NarrowBreakpoint } from "./pageRoute.js";

/**
 * Edits to a tablet or phone layout. Each one keeps only what differs from
 * desktop, as pageRoute.ts stores it: content stays shared, so a change of
 * words or style shows at every width while a box moved on the phone moves
 * on the phone alone.
 */

const EMPTY: BreakpointOverride = { boxes: {}, height: null, hidden: [] };

const withOverride = (
  page: PageDesign,
  at: NarrowBreakpoint,
  change: (override: BreakpointOverride) => BreakpointOverride
): PageDesign => ({
  ...page,
  breakpoints: {
    ...page.breakpoints,
    [at]: change(page.breakpoints?.[at] ?? EMPTY),
  },
});

/** Boxes placed at this width, beside any placed before. */
export const withBoxesAt = (
  page: PageDesign,
  at: NarrowBreakpoint,
  boxes: Record<string, PageBox>
): PageDesign =>
  withOverride(page, at, (o) => ({ ...o, boxes: { ...o.boxes, ...boxes } }));

/** Back to the desktop box, scaled across. */
export const resetBoxAt = (
  page: PageDesign,
  at: NarrowBreakpoint,
  id: string
): PageDesign =>
  withOverride(page, at, (o) => {
    const { [id]: _placed, ...boxes } = o.boxes;
    return { ...o, boxes };
  });

/** Left out at this width, or brought back. */
export const withHiddenAt = (
  page: PageDesign,
  at: NarrowBreakpoint,
  id: string,
  hidden: boolean
): PageDesign =>
  withOverride(page, at, (o) => ({
    ...o,
    hidden: hidden
      ? [...new Set([...o.hidden, id])]
      : o.hidden.filter((item) => item !== id),
  }));

/** The page's height at this width; null follows desktop. */
export const withHeightAt = (
  page: PageDesign,
  at: NarrowBreakpoint,
  height: number | null
): PageDesign => withOverride(page, at, (o) => ({ ...o, height }));

export const isHiddenAt = (
  page: PageDesign,
  at: NarrowBreakpoint,
  id: string
) => Boolean(page.breakpoints?.[at]?.hidden.includes(id));

export const isPlacedAt = (
  page: PageDesign,
  at: NarrowBreakpoint,
  id: string
) => Boolean(page.breakpoints?.[at]?.boxes[id]);
