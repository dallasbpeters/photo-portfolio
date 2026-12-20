import { isVisitorText, withVisitorText } from "../../../config/visitorText";
import type { BoardItem } from "../../types";

/**
 * A design made on the canvas (a card, a letterhead, a slide deck) with a
 * client's own words in it. Only the text layers the studio opened take
 * words; everything else is the board's, as it was designed.
 */

/** The design's layers, the open ones saying what this copy says. */
export const withWords = (
  items: BoardItem[],
  words: Record<string, string>
): BoardItem[] =>
  items.map((item) => {
    const own = words[item.id];
    return own !== undefined && isVisitorText(item)
      ? { ...item, body: own }
      : item;
  });

/**
 * Every text layer opened for clients, named by its job where it has one
 * (`labels`, by copy role), else by its first words.
 */
export const openToClients = (
  items: BoardItem[],
  labels: Record<string, string> = {}
): BoardItem[] =>
  items.map((item) => {
    if (!(item.kind === "text" && item.body?.trim())) {
      return item;
    }
    const role = (item.config as { copyRole?: string } | null)?.copyRole;
    // No job of its own, and an email in it: the contact lines.
    const lines = item.body.includes("@") ? labels.contact : undefined;
    const label = (role ? labels[role] : undefined) ?? lines;
    return {
      ...item,
      config: {
        ...withVisitorText(item, true),
        ...(label ? { visitorLabel: label } : {}),
      },
    };
  });

/** How many text layers a client may change. */
export const openCount = (items: BoardItem[]): number =>
  items.filter(isVisitorText).length;
