import { toast } from "sonner";
import { pageDesignOf } from "../../../config/pageDesign.js";
import type { BoardItem } from "../../types";
import { selectedItems } from "../geometry/selectionModel";
import {
  BOARD_COPY,
  clipboardHtml,
  htmlToLayers,
  withPastedLayers,
} from "../pages/htmlImport";
import { withPastedSection } from "../pages/htmlSection";

/**
 * HTML pasted on the board, with a page frame selected, goes into that page
 * as its own layers (htmlImport.ts), so a copy from the Board Capture
 * extension needn't wait for the page builder to be opened. With no page
 * selected, the extension's copy says where to put it; any other HTML (a
 * paste of copied words) is left to the board.
 */
export const pasteHtmlOnBoard = (
  e: ClipboardEvent,
  /** The board as it is now: read again once the HTML is made into layers. */
  live: {
    current: {
      items: BoardItem[];
      onChange: (items: BoardItem[]) => void;
      selection: ReadonlySet<string>;
    };
  }
): boolean => {
  const p = live.current;
  const html = clipboardHtml(e.clipboardData);
  if (!html) {
    return false;
  }
  const chosen = selectedItems(p.selection, p.items);
  const [frame] = chosen.length === 1 ? chosen : [];
  const design = frame ? pageDesignOf(frame.config) : null;
  if (!(frame && design)) {
    if (html.includes(BOARD_COPY)) {
      e.preventDefault();
      toast.message(
        "Select a page frame first, or open it, then paste to add this to it."
      );
      return true;
    }
    return false;
  }
  e.preventDefault();
  htmlToLayers(html, design.width)
    .then((clip) => {
      const next =
        (clip?.section && withPastedSection(design, clip.section)) ||
        (clip && withPastedLayers(design, clip));
      if (!next) {
        toast.error("Nothing in that HTML could be added to the page.");
        return;
      }
      const now = live.current;
      now.onChange(
        now.items.map((item) =>
          item.id === frame.id
            ? { ...item, config: { ...item.config, pageDesign: next } }
            : item
        )
      );
      toast.success(`Pasted into ${frame.body || "the page"}`);
    })
    .catch(() => toast.error("Couldn't read that HTML."));
  return true;
};
