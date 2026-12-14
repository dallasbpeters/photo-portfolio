const LIST_ITEM_BREAK = /\r?\n/;

/**
 * A list's lines as items, blank lines dropped. Each gets a key that stays
 * unique when two lines say the same thing.
 */
export const orderedListItems = (
  text: string
): { key: string; text: string }[] => {
  const occurrences = new Map<string, number>();
  return text
    .split(LIST_ITEM_BREAK)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const occurrence = occurrences.get(item) ?? 0;
      occurrences.set(item, occurrence + 1);
      return { key: `${item}-${occurrence}`, text: item };
    });
};
