/**
 * Where a card's content sits when the card is taller than it (a card in a
 * row, a full-height card, a card given a height): at the top, the middle,
 * the bottom, or spread: all at the top but its last part (the footer),
 * which drops to the foot.
 */
export const CONTENT_ALIGNS = ["start", "center", "end", "between"] as const;
export type ConceptContentAlign = (typeof CONTENT_ALIGNS)[number];

/** Each as the card's `align-content`; Spread adds a rule of its own. */
export const CONTENT_ALIGN_CSS: Record<ConceptContentAlign, string> = {
  between: "start",
  center: "center",
  end: "end",
  start: "start",
};
