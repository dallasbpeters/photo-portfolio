import { browserConfigOf } from "../../../config/nodes/browser.js";
import { BLANK_ITEM } from "../../components/admin/boardEditor/placement";
import type { BoardItem } from "../../types";
import { newItemId } from "../io/newItemId";

/**
 * A browser node's screenshot put out on the board as a picture of its own:
 * the uploaded file itself, every pixel the capture took (a Retina screen's
 * two to one included), not the node's scaled-down view of it, and without
 * the markup drawn over it.
 *
 * It lands beside the node at the page's own width (the capture's pixels at
 * up to two to one), so it reads at the size the page was seen at and zooms
 * in sharp.
 */

/** Wider than this on the board and a page is too big to work around. */
const MOST_WIDE = 1440;
const GAP = 48;

export const captureImageItem = (
  node: BoardItem,
  items: BoardItem[]
): BoardItem | null => {
  if (node.nodeType !== "browser") {
    return null;
  }
  const { capture, title, pageUrl } = browserConfigOf(node.config);
  if (!capture) {
    return null;
  }
  // A capture this wide was taken at two pixels to the point: show it at one.
  const shown = capture.width > MOST_WIDE ? capture.width / 2 : capture.width;
  const width = Math.round(Math.min(MOST_WIDE, shown));
  const height = Math.round((width * capture.height) / capture.width);
  return {
    ...BLANK_ITEM,
    body: title || pageUrl || "Screenshot",
    height,
    id: newItemId(),
    imageUrl: capture.url,
    kind: "reference" as const,
    thumbUrl: capture.url,
    width,
    x: Math.round(node.x + node.width + GAP),
    y: Math.round(node.y),
    z: Math.max(0, ...items.map((i) => i.z)) + 1,
  };
};
