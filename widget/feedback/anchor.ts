/**
 * Where a pin sits, found again on a later visit.
 *
 * A pin is kept as the element it was put on (a CSS selector) and its spot
 * inside that element (shares of its width and height), so it follows the
 * element when the page reflows or the window is another size. When the
 * element is gone, the spot on the page it was saved at is used instead.
 */

/** Ids a framework makes up on each render: never stable enough to keep. */
const MADE_UP_ID = /^(:r|radix-|headlessui-|react-|ember\d)|\d{4,}|[:.]/;

const MAX_DEPTH = 14;

const cssEscape = (value: string): string =>
  typeof CSS !== "undefined" && CSS.escape
    ? CSS.escape(value)
    : value.replace(/["\\]/g, "\\$&");

const nthOfType = (el: Element): number => {
  let n = 1;
  let prev = el.previousElementSibling;
  while (prev) {
    if (prev.tagName === el.tagName) {
      n += 1;
    }
    prev = prev.previousElementSibling;
  }
  return n;
};

/** One step of the path: the tag, a name Framer or a test gave it, its place. */
const step = (el: Element): string => {
  const tag = el.tagName.toLowerCase();
  const framer = el.getAttribute("data-framer-name");
  const test = el.getAttribute("data-testid");
  let named = "";
  if (test) {
    named = `[data-testid="${cssEscape(test)}"]`;
  } else if (framer) {
    named = `[data-framer-name="${cssEscape(framer)}"]`;
  }
  return `${tag}${named}:nth-of-type(${nthOfType(el)})`;
};

const stableId = (el: Element): string | null =>
  el.id && !MADE_UP_ID.test(el.id) ? `#${cssEscape(el.id)}` : null;

/** A selector that finds this element, and only it, on this page. */
export const selectorFor = (el: Element, root: Document = document): string => {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node !== root.body && parts.length < MAX_DEPTH) {
    const id = stableId(node);
    if (id) {
      parts.unshift(id);
      break;
    }
    parts.unshift(step(node));
    node = node.parentElement;
  }
  if (node === root.body || !node) {
    parts.unshift("body");
  }
  return parts.join(" > ");
};

export const findBySelector = (
  selector: string | null,
  root: Document = document
): Element | null => {
  if (!selector) {
    return null;
  }
  try {
    return root.querySelector(selector);
  } catch {
    return null;
  }
};

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** A point inside an element, as shares of its width and height. */
export const spotIn = (
  rect: { height: number; left: number; top: number; width: number },
  clientX: number,
  clientY: number
): { x: number; y: number } => ({
  x: rect.width > 0 ? clamp01((clientX - rect.left) / rect.width) : 0.5,
  y: rect.height > 0 ? clamp01((clientY - rect.top) / rect.height) : 0.5,
});

export interface SavedSpot {
  selector: string | null;
  view: { docX: number; docY: number } | null;
  x: number | null;
  y: number | null;
}

/**
 * Where a saved pin is now, in the page's coordinates (pixels from the
 * document's top left), or null when nothing places it.
 */
export const placeSpot = (
  spot: SavedSpot,
  root: Document = document
): { left: number; top: number } | null => {
  const el = findBySelector(spot.selector, root);
  const win = root.defaultView ?? window;
  if (el && spot.x !== null && spot.y !== null) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        left: rect.left + win.scrollX + spot.x * rect.width,
        top: rect.top + win.scrollY + spot.y * rect.height,
      };
    }
  }
  if (spot.view) {
    const width = root.documentElement.scrollWidth;
    return { left: spot.view.docX * width, top: spot.view.docY };
  }
  return null;
};
