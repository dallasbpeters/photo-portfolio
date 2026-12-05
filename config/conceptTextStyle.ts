import type { ConceptStyle } from "./conceptStyle.js";
import type { ReviewConceptElement } from "./reviewConcept.js";

/**
 * A component whose words are set by a kit Text component (textStyleId):
 * the Text component's typeface, size, weight and line height replace its
 * own, and its word styles are the component's where it has none of its
 * own. What the component's copy has set itself (its overrides) it keeps.
 */
const TYPE_KEYS = [
  "fontFamily",
  "fontId",
  "fontRef",
  "fontVar",
  "fontSize",
  "fontWeight",
  "lineHeight",
] as const;

export const withTextStyle = (
  element: ReviewConceptElement,
  styles: ConceptStyle[]
): ReviewConceptElement => {
  const style =
    element.textStyleId &&
    styles.find((s) => s.id === element.textStyleId && s.kind === "text");
  if (!style) {
    return element;
  }
  const own = new Set<string>(element.overrides ?? []);
  const next: Record<string, unknown> = { ...element };
  for (const key of TYPE_KEYS) {
    if (!own.has(key) && style.look[key] !== undefined) {
      next[key] = style.look[key];
    }
  }
  if (!(own.has("wordStyles") || element.wordStyles?.length)) {
    const words = style.look.wordStyles;
    if (words?.length) {
      next.wordStyles = words;
    }
  }
  return next as unknown as ReviewConceptElement;
};
