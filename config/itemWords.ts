/**
 * A board item's words, for an agent reading the board: a note's or text's
 * body, or for a component on the board (a Note node, say) the words typed
 * into its fields, kept in config.props. Read from the body alone, a board
 * of Note nodes looked empty to every agent (api/_lib/mcpBoardTools.ts
 * read_board, src/boards/agent/boardSummary.ts).
 */

const URLISH = /^(https?:|data:|blob:|\/)/;

export interface ItemWithWords {
  body: string | null;
  config?: unknown;
  kind: string;
}

export const itemWords = (item: ItemWithWords, max = 300): string | null => {
  if (item.body?.trim()) {
    return item.body.slice(0, max);
  }
  const props = (item.config as { props?: unknown } | null | undefined)?.props;
  if (!props || typeof props !== "object") {
    return null;
  }
  const words = Object.values(props as Record<string, unknown>)
    .filter((v): v is string => typeof v === "string" && v.trim() !== "")
    .filter((v) => !URLISH.test(v.trim()))
    .join("\n");
  return words ? words.slice(0, max) : null;
};

/** The component an item is an instance of, or null. */
export const itemComponent = (item: ItemWithWords): string | null => {
  const id = (item.config as { component?: unknown } | null | undefined)
    ?.component;
  return item.kind === "component" && typeof id === "string" ? id : null;
};
