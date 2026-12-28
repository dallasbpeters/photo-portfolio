/**
 * Finds where the Framer project uses a component, so its picture shows it
 * with real words on the background it was drawn for. Pages come first, then
 * the layouts around them, then other components.
 */

import { eachOf } from "./docs-framer-read.mjs";

const VIEWPORT = 1200;
const MENU = 130;
const CORNER = 80;
const LEFT_CORNER = 340;
const RIGHT_CORNER = 130;
const TALLEST = 2000;
const MEASURED = 12;

/**
 * Whether the site's fixed parts cover some of the box in a picture of a
 * whole page: the menu on top, and the small buttons in the bottom corners of
 * the first screen.
 */
export const isCovered = ({ height, width, x, y }, hostWidth) => {
  const inCorners = y + height > VIEWPORT - CORNER && y < VIEWPORT;
  return (
    y < MENU ||
    (inCorners && (x < LEFT_CORNER || x + width > hostWidth - RIGHT_CORNER))
  );
};

/**
 * The best of the uses that were measured: one that nothing covers, on the
 * first kind of place that has one, and the largest of those.
 * @template {{ box: { height: number, width: number, x: number, y: number }, hostWidth: number, rank: number }} Use
 * @param {Use[]} uses
 */
export const bestUse = (uses) => {
  const cost = ({ box, hostWidth, rank }) =>
    rank * 2 + (rank === 0 && isCovered(box, hostWidth) ? 1 : 0);
  const area = ({ box }) => box.width * Math.min(box.height, TALLEST);
  return uses
    .filter(({ box }) => box.width > 1 && box.height > 1)
    .sort((a, b) => cost(a) - cost(b) || area(b) - area(a))[0];
};

/** The breakpoint or variant that a page or component is drawn in first. */
const firstFrame = async (scope) => {
  const frames = await scope.getChildren();
  return frames.find((frame) => frame.isPrimaryBreakpoint) ?? frames[0];
};

/** Every place in the project that holds components, in order of rank. */
export const readUses = async (framer) => {
  const [pages, layouts, components] = await Promise.all([
    framer.getNodesWithType("WebPageNode"),
    framer.getNodesWithType("LayoutTemplateNode").catch(() => []),
    framer.getNodesWithType("ComponentNode"),
  ]);
  const scopes = [
    ...pages.map((scope) => ({ rank: scope.collectionId ? 2 : 0, scope })),
    ...layouts.map((scope) => ({ rank: 1, scope })),
    ...components.map((scope) => ({ rank: 3, scope })),
  ];
  const uses = [];
  await eachOf(scopes, async ({ rank, scope }) => {
    const host = await firstFrame(scope);
    if (!host) {
      return;
    }
    const nodes = await host.getNodesWithType("ComponentInstanceNode");
    for (const node of nodes) {
      if (node.visible !== false) {
        uses.push({ host, node, rank, scope: scope.id });
      }
    }
  });
  return uses.sort((a, b) => a.rank - b.rank || a.scope.localeCompare(b.scope));
};

/** The place that shows a component best, or undefined when nothing uses it. */
export const findUse = async ({ ids, measure, uses }) => {
  const matching = uses
    .filter(
      ({ node, scope }) =>
        !ids.includes(scope) &&
        ids.some((id) => node.componentIdentifier.includes(id))
    )
    .slice(0, MEASURED);
  const measured = await Promise.all(
    matching.map(async (use) => ({ ...use, ...(await measure(use)) }))
  );
  return bestUse(measured);
};
