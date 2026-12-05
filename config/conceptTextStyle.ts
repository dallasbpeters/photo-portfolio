import type { ConceptStyle } from "./conceptStyle.js";
import type { ReviewConceptElement } from "./reviewConcept.js";

/**
 * A component whose words are set by a kit Text component (textStyleId):
 * the Text component's typeface, size, weight and line height are its
 * defaults, and its word styles are the component's where it has none.
 * What the component sets itself after picking it (textOwn), and what a
 * copy has set (its overrides), it keeps.
 */
export const TYPE_KEYS = [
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
  const own = new Set<string>([
    ...(element.overrides ?? []),
    ...(element.textOwn ?? []),
  ]);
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

/** The typeface keys, as one choice: setting one keeps all four. */
const FACE_KEYS = new Set(["fontFamily", "fontId", "fontRef", "fontVar"]);

/**
 * An edit to a component set in a Text component: the type settings it
 * changes become its own (textOwn), so the Text component stops setting
 * them. Picking another Text component, or none, starts again.
 */
export const withTextOwn = (
  element: ReviewConceptElement,
  patch: Partial<ReviewConceptElement>
): Partial<ReviewConceptElement> => {
  if ("textStyleId" in patch) {
    return { ...patch, textOwn: undefined };
  }
  if (!element.textStyleId) {
    return patch;
  }
  const changed = TYPE_KEYS.filter((key) => key in patch);
  if (!changed.length) {
    return patch;
  }
  const keys = changed.some((k) => FACE_KEYS.has(k))
    ? [...changed, ...FACE_KEYS]
    : changed;
  return {
    ...patch,
    textOwn: [...new Set([...(element.textOwn ?? []), ...keys])],
  };
};
