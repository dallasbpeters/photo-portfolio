import type { BoardItem } from "../../types";
import { isDesignFrame } from "../geometry/frameLock";

/**
 * Designed frames in reading order: top to bottom, then left to right.
 *
 * Its own module so a page can count what it could download without loading
 * the renderer that draws the files (downloadFrames, frameRender), which is
 * the heaviest code on a published board and only runs on a click.
 */
export const downloadableFrames = (items: BoardItem[]): BoardItem[] =>
  items
    .filter((item) => isDesignFrame(item, items))
    .sort((a, b) => a.y - b.y || a.x - b.x);
