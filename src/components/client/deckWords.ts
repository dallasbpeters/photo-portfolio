import { isVisitorText, withVisitorText } from "../../../config/visitorText";
import { type BrandComponent, instanceOf } from "../../boards/components/model";
import type { BoardItem } from "../../types";

/**
 * A design made on the canvas (a card, a letterhead, a slide deck) with a
 * client's own words in it. Only the text layers the studio opened take
 * words; everything else is the board's, as it was designed.
 */

/** The design's layers, the open ones saying what this copy says. */
export const withWords = (
  items: BoardItem[],
  words: Record<string, string>,
  components: BrandComponent[] = []
): BoardItem[] =>
  items.map((item) => {
    const own = words[item.id];
    if (own !== undefined && isVisitorText(item)) {
      return { ...item, body: own };
    }
    const instance = instanceOf(item);
    const component = components.find((one) => one.id === instance?.component);
    if (!(instance && component)) {
      return item;
    }
    const props = { ...instance.props };
    let changed = false;
    for (const prop of component.props) {
      const value = words[`${item.id}:${prop.id}`];
      if (
        prop.type === "text" &&
        prop.overridable !== false &&
        value !== undefined
      ) {
        props[prop.id] = value;
        changed = true;
      }
    }
    return changed
      ? { ...item, config: { ...(item.config ?? {}), props } }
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
