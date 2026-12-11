import {
  MAX_GROUP_DEPTH,
  MAX_SLOT_ELEMENTS,
} from "../../../config/conceptSlots.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";

/**
 * The shape of pasted HTML as it is read into layers (htmlImport.ts): which
 * elements draw, which wrapper holds just one thing, and how deep groups may
 * go once the whole is read.
 */

/**
 * Layers with every group past the deepest a page holds (MAX_GROUP_DEPTH)
 * opened, its layers set in the group above: nothing is lost, only nesting.
 */
export const flattenDeep = (
  elements: ReviewConceptElement[],
  depth: number
): ReviewConceptElement[] =>
  elements
    .flatMap((element) => {
      if (!element.group) {
        return [element];
      }
      if (depth >= MAX_GROUP_DEPTH) {
        return flattenDeep(element.group.elements, depth);
      }
      return [
        {
          ...element,
          group: {
            ...element.group,
            elements: flattenDeep(element.group.elements, depth + 1).slice(
              0,
              MAX_SLOT_ELEMENTS
            ),
          },
        },
      ];
    })
    .slice(0, MAX_SLOT_ELEMENTS);

/** Whether an element draws: not hidden, and with a size. */
export const isShown = (el: Element, win: Window) => {
  const s = win.getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  return (
    s.display !== "none" &&
    s.visibility !== "hidden" &&
    rect.width >= 1 &&
    rect.height >= 1
  );
};

/** A wrapper's one shown child, when it holds nothing else (no loose words). */
export const onlyChild = (el: Element, win: Window): Element | null => {
  const shown = [...el.children].filter((child) => isShown(child, win));
  const loose = [...el.childNodes].some(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()
  );
  return shown.length === 1 && !loose ? (shown[0] ?? null) : null;
};
