import type { ReviewConceptElement } from "./reviewConcept.js";

/**
 * Kinds drawn whole, with no words or box to set: a layer with no kit style
 * shows every type, box and fill control, but these would use none of them.
 */
const DRAWN_ONLY: ReadonlySet<string> = new Set([
  "canvas",
  "divider",
  "framer",
  "logo",
  "progress",
  "shader",
  "skeleton",
]);

/**
 * Whether an element shows every control: one that follows no kit style is
 * styled right where it is (type, color, fill, border, corners), on the page
 * or inside a card's slot alike. A linked one shows what its kit style
 * allows, except a layout group, which is a box like any other.
 */
export const editsEverything = (
  element: Pick<ReviewConceptElement, "kind" | "styleId">
): boolean =>
  element.kind === "group" ||
  !(element.styleId || DRAWN_ONLY.has(element.kind));
