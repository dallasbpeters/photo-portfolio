/**
 * Finds where the Framer project uses a component, so its picture shows it
 * with real words on the background it was drawn for. Pages come first, then
 * the layouts around them, then other components.
 */

import { eachOf } from "./docs-framer-read.mjs";

const TRIED = 4;
const PAGE = 0;
const LAYOUT = 1;
const DETAIL = 2;
const COMPONENT = 3;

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
    ...pages.map((scope) => ({
      rank: scope.collectionId ? DETAIL : PAGE,
      scope,
    })),
    ...layouts.map((scope) => ({ rank: LAYOUT, scope })),
    ...components.map((scope) => ({ rank: COMPONENT, scope })),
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

/** The first few places that use one of these code files or components. */
export const usesOf = (uses, ids) =>
  uses
    .filter(
      ({ node, scope }) =>
        !ids.includes(scope) &&
        ids.some((id) => node.componentIdentifier.includes(id))
    )
    .slice(0, TRIED);

/**
 * Whether a place is on a page of the site, where it has its real words. A
 * collection's detail page doesn't count: Framer pictures it with no item.
 */
export const isOnPage = ({ rank }) => rank === PAGE;
