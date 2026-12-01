import {
  siteComponentsOf,
  syncInstances,
  usesComponent,
} from "../../../config/pageComponents.js";
import { type PageDesign, pageDesignOf } from "../../../config/pageDesign.js";
import type { BoardItem } from "../../types";
import { newItemId } from "../io/newItemId";

/** Components nest at most this deep, so a change reaches this far up. */
const MAX_PASSES = 4;
const GAP = 120;

/**
 * The board after the component frame `changedId` was edited: every page
 * and component that holds an instance of it is refilled, then whatever
 * holds those, so nested components follow too.
 */
export const syncBoardComponents = (
  items: BoardItem[],
  changedId: string
): BoardItem[] => {
  let next = items;
  let changed = new Set([changedId]);
  for (let pass = 0; pass < MAX_PASSES && changed.size; pass += 1) {
    const components = siteComponentsOf(next);
    const touched = new Set<string>();
    next = next.map((item) => {
      const page = pageDesignOf(item.config);
      if (
        !page ||
        changed.has(item.id) ||
        ![...changed].some((id) => usesComponent(page, id))
      ) {
        return item;
      }
      if (page.component) {
        touched.add(item.id);
      }
      return {
        ...item,
        config: { ...item.config, pageDesign: syncInstances(page, components) },
      };
    });
    changed = touched;
  }
  return next;
};

/**
 * A new component frame beside the page it was made on, below any
 * components already there, at half the page's pixels as page frames are.
 */
export const componentFrame = (
  items: readonly BoardItem[],
  from: BoardItem,
  page: PageDesign,
  /** The fields every new board item starts with (placement.ts). */
  blank: Omit<BoardItem, "height" | "id" | "kind" | "width" | "x" | "y" | "z">
): BoardItem => {
  const width = page.width / 2;
  const height = page.height / 2;
  const x = from.x + from.width + GAP;
  const below = items
    .filter((item) => pageDesignOf(item.config)?.component && item.x === x)
    .reduce(
      (bottom, item) => Math.max(bottom, item.y + item.height),
      from.y - GAP
    );
  return {
    ...blank,
    body: page.component?.name ?? "Component",
    config: { designed: true, pageDesign: page },
    height,
    id: newItemId(),
    kind: "frame",
    width,
    x,
    y: below + GAP,
    z: 0,
  };
};
