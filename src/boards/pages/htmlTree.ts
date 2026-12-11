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
        // Set in the group above, what was pinned in this one flows instead.
        return flattenDeep(element.group.elements.map(unpinned), depth);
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

/** Whether a box sits in the middle of its parent, with room on each side. */
export const isCentered = (el: Element, rect: DOMRect) => {
  const parent = el.parentElement?.getBoundingClientRect();
  if (!parent) {
    return false;
  }
  const left = rect.left - parent.left;
  const right = parent.right - rect.right;
  return left > 8 && Math.abs(left - right) <= 2;
};

/** A grid's least column width: its columns fold onto a phone's screen. */
export const columnMinOf = (rect: DOMRect, columns: number, gap: number) =>
  Math.floor(((rect.width - gap * (columns - 1)) / columns) * 0.85);

const LAID_OVER = new Set(["absolute", "fixed"]);

/** Whether a layer is pinned in place over the rest. */
export const isPinned = (element: ReviewConceptElement) =>
  element.layoutItem?.position === "absolute";

/** A group that draws nothing of its own: no fill, edge or corners. */
const bareGroup = (element: ReviewConceptElement) =>
  Boolean(element.group) &&
  element.background === "transparent" &&
  !element.borderWidth &&
  !element.radius;

const SIDES = [
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
] as const;

/**
 * Layers with each group that only wraps another (both drawing nothing)
 * made one: the outer's place and size, the inner's layout, both paddings.
 * Sliders and cards nest wrappers deep; each one taken out is a level of
 * nesting kept for what they hold.
 */
export const dissolveBare = (
  elements: ReviewConceptElement[]
): ReviewConceptElement[] =>
  elements.map((element) => {
    if (!element.group) {
      return element;
    }
    const kids = dissolveBare(element.group.elements);
    const [only] = kids;
    const inner = only?.group;
    if (
      kids.length === 1 &&
      only &&
      inner &&
      !isPinned(only) &&
      bareGroup(element) &&
      bareGroup(only)
    ) {
      const padding = Object.fromEntries(
        SIDES.map((side) => [
          side,
          (element.group?.[side] ?? 0) + (inner[side] ?? 0),
        ])
      );
      return { ...element, group: { ...inner, ...padding } };
    }
    return { ...element, group: { ...element.group, elements: kids } };
  });

/** A layer no longer pinned in place: in the flow, its size kept. */
const unpinned = (element: ReviewConceptElement): ReviewConceptElement => {
  if (element.layoutItem?.position !== "absolute") {
    return element;
  }
  const { left: _l, position: _p, top: _t, ...rest } = element.layoutItem;
  return { ...element, layoutItem: rest };
};

/**
 * Whether a block sets its boxes side by side (inline-blocks: a slider's
 * slides): more than one, all starting at the same height.
 */
export const inLine = (el: Element, win: Window) => {
  const tops = [...el.children]
    .filter((child) => isShown(child, win))
    .map((child) => Math.round(child.getBoundingClientRect().top));
  const [first] = tops;
  return (
    tops.length > 1 &&
    first !== undefined &&
    tops.every((top) => Math.abs(top - first) <= 2)
  );
};

/**
 * Whether an element is laid over the rest: "repeat" when another of the
 * same place and size already is (tab panels stacked, only one ever shown).
 */
export const laidOver = (
  el: Element,
  win: Window,
  seen: Set<string>
): boolean | "repeat" => {
  if (!LAID_OVER.has(win.getComputedStyle(el).position)) {
    return false;
  }
  const r = el.getBoundingClientRect();
  const key = [r.left, r.top, r.width, r.height].map(Math.round).join(",");
  if (seen.has(key)) {
    return "repeat";
  }
  seen.add(key);
  return true;
};

/**
 * A laid-over element's layers pinned where it sat in its parent: one layer
 * as it is, several in a group of their own (made by `wrap`).
 */
export const pinned = (
  layers: ReviewConceptElement[],
  at: DOMRect,
  parent: DOMRect,
  wrap: (inside: ReviewConceptElement[]) => ReviewConceptElement
): ReviewConceptElement[] => {
  const [only] = layers;
  const one =
    layers.length === 1 && only
      ? only
      : { ...wrap(layers), background: "transparent", borderWidth: 0 };
  return [
    {
      ...one,
      layoutItem: {
        ...one.layoutItem,
        height: { mode: "fixed", value: Math.round(at.height) },
        left: Math.round(at.left - parent.left),
        position: "absolute",
        top: Math.round(at.top - parent.top),
        width: { mode: "fixed", value: Math.round(at.width) },
      },
    },
  ];
};
