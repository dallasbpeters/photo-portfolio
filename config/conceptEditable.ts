import type { ConceptStyleProp } from "./conceptStyle.js";
import type { ReviewConceptElement } from "./reviewConcept.js";

/**
 * What a copy of a kit component may always set for itself, whatever its
 * kit style lists (conceptStyle.ts applies the style; the inspector shows
 * these fields on every linked copy).
 */

/** Props that hold a layer's words: always a copy's own to write. */
export const WORD_PROPS = ["text", "title", "body", "headerText"] as const;

/** Text color, painted words, a card's look, and where content sits. */
export const ALWAYS_EDITABLE = [
  "color",
  "wordStyles",
  "cardLook",
  "contentAlign",
  "textAlign",
] as const;

/** A card copy's own too: its title's type, and its body's size. */
export const CARD_TYPE_EDITABLE = [
  "fontSize",
  "titleTypeface",
  "titleWeight",
  "titleLineHeight",
  "titleColor",
  "bodySize",
] as const;

export const alwaysEditable = (
  kind: ReviewConceptElement["kind"]
): readonly ConceptStyleProp[] => [
  ...ALWAYS_EDITABLE,
  ...WORD_PROPS,
  ...(kind === "card" ? CARD_TYPE_EDITABLE : []),
];
