import { stepsOf } from "./conceptSteps.js";
import { type PageDesign, pageElementBox } from "./pageDesign.js";
import { gridCells, tracksOf } from "./pageFrameGrid.js";

/**
 * The side navs a page's sections make room for: panels docked on the
 * page's left, at any width a phone or wider. Placed freely, one near the left edge and
 * at most 40% of the page wide; in a layout grid, one in the first column
 * that does not span them all. A panel that slides in over the page takes
 * no room. Their drawn width is measured where the page is drawn
 * (src/sites/navInset.ts), as a grid column sized to its content is known
 * only then.
 */

/** A panel this close to the left edge is docked there. */
const DOCKED_WITHIN = 24;
/** Wider than this share of the page, it is content, not a nav. */
const MAX_SHARE = 0.4;
/** A page narrower than a small phone has no room for a nav beside it. */
const MIN_PAGE_WIDTH = 360;

export const dockedNavIds = (page: PageDesign): string[] => {
  if (page.width < MIN_PAGE_WIDTH) {
    return [];
  }
  const elements = stepsOf(page.concept)[0]?.elements ?? [];
  const panels = elements.filter((el) => el.kind === "panel" && !el.slideFrom);
  if (panels.length === 0) {
    return [];
  }
  const grid = page.grid?.enabled ? page.grid : null;
  if (grid) {
    const cells = gridCells(grid, elements);
    const count = tracksOf(grid.columns).length;
    return panels
      .filter((el) => {
        const cell = cells.get(el.id);
        return cell?.column === 1 && cell.columnSpan < count;
      })
      .map((el) => el.id);
  }
  return panels
    .filter((el) => {
      const box = pageElementBox(page, el, elements.indexOf(el));
      return box.x <= DOCKED_WITHIN && box.width <= page.width * MAX_SHARE;
    })
    .map((el) => el.id);
};

/**
 * The top bars of an app shell: navbars (a breadcrumb, a toolbar) beside the
 * side nav. The sections start under them (navInset.ts --page-shell-top).
 */
export const shellBarIds = (page: PageDesign): string[] => {
  const navs = dockedNavIds(page);
  return (stepsOf(page.concept)[0]?.elements ?? [])
    .filter((el) => !navs.includes(el.id) && el.kind === "navbar")
    .map((el) => el.id);
};

/**
 * True when the page's canvas holds only its docked side navs, and any top
 * bars beside them: an app shell. The canvas is then a sidebar that stays
 * in view while the sections scroll beside it, under the bars, rather than
 * a first screen of empty page with the sections below it.
 */
export const isNavShell = (page: PageDesign): boolean => {
  const navs = dockedNavIds(page);
  const bars = shellBarIds(page);
  const elements = stepsOf(page.concept)[0]?.elements ?? [];
  return (
    // A side nav, top bars, or both: anything but an empty canvas.
    navs.length + bars.length > 0 &&
    Boolean(page.sections?.length) &&
    elements.every((el) => navs.includes(el.id) || bars.includes(el.id))
  );
};
