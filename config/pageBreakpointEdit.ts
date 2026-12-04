import type { BreakpointStyle } from "./pageBreakpointStyle.js";
import type { PageBox, PageDesign } from "./pageDesign.js";
import type { FrameGrid } from "./pageFrameGrid.js";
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

/** This width's own layout grid: moves in the grid change this width only. */
export const withGridAt = (
  page: PageDesign,
  at: NarrowBreakpoint,
  grid: FrameGrid
): PageDesign => withOverride(page, at, (o) => ({ ...o, grid }));

/** Back to desktop: its box scaled across, and its sizes and stack. */
export const resetBoxAt = (
  page: PageDesign,
  at: NarrowBreakpoint,
  id: string
): PageDesign =>
  withOverride(page, at, (o) => {
    const { [id]: _placed, ...boxes } = o.boxes;
    const { [id]: _styled, ...styles } = o.styles ?? {};
    return { ...o, boxes, styles };
  });

/** Every layer's sizes and stacks at this width, at once. */
export const withStylesAt = (
  page: PageDesign,
  at: NarrowBreakpoint,
  styles: Record<string, BreakpointStyle>
): PageDesign => withOverride(page, at, (o) => ({ ...o, styles }));

/** A layer's sizes and stack at this width; an empty style follows desktop. */
export const withStyleAt = (
  page: PageDesign,
  at: NarrowBreakpoint,
  id: string,
  style: BreakpointStyle
): PageDesign =>
  withOverride(page, at, (o) => {
    const { [id]: _old, ...styles } = o.styles ?? {};
    return Object.keys(style).length > 0
      ? { ...o, styles: { ...styles, [id]: style } }
      : { ...o, styles };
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

/** Whether a layer differs from desktop here, in place or in style. */
export const isPlacedAt = (
  page: PageDesign,
  at: NarrowBreakpoint,
  id: string
) =>
  Boolean(
    page.breakpoints?.[at]?.boxes[id] || page.breakpoints?.[at]?.styles?.[id]
  );
