import { cleanTriggers, type StateTrigger } from "./componentTriggers.js";
import { createConceptElement } from "./conceptDefaults.js";
import { MAX_SLOT_ELEMENTS } from "./conceptSlots.js";
import { freshIds } from "./conceptSteps.js";
import {
  componentSize,
  fitsInInstance,
  variantRoot,
} from "./pageComponents.js";
import { boxOf, type PageDesign } from "./pageDesign.js";
import type { ReviewConceptElement } from "./reviewConcept.js";

/**
 * Variants and states for site components, as Framer has them. The first
 * variant added turns the component frame's layers into a stateful group
 * whose first child, Default, is what the frame held; each later variant
 * starts as a copy to change. Hover and Pressed come with their trigger, so
 * an instance reacts on the page and on the published site with nothing
 * more to set.
 */

export type NewVariant = "variant" | "hover" | "press";

const NAMES: Record<NewVariant, string> = {
  hover: "Hover",
  press: "Pressed",
  variant: "Variant",
};

/** The frame's layers as the Default variant: one layer, or a group. */
const defaultVariant = (page: PageDesign): ReviewConceptElement => {
  const { elements } = page.concept;
  const size = componentSize(page);
  const fixed = (value: number) => ({ mode: "fixed" as const, value });
  const first = elements[0] && boxOf(page, elements[0].id, 0);
  // A lone layer at the corner is the variant itself: one level less.
  if (elements.length === 1 && first && first.x === 0 && first.y === 0) {
    return {
      ...elements[0],
      layoutItem: {
        ...elements[0].layoutItem,
        height: fixed(first.height),
        width: fixed(first.width),
      },
      stateName: "Default",
    };
  }
  const group = createConceptElement("group");
  return {
    ...group,
    group: {
      ...group.group,
      clip: true,
      elements: elements.map((element, index) => {
        const box = boxOf(page, element.id, index);
        return {
          ...element,
          layoutItem: {
            height: fixed(box.height),
            left: box.x,
            position: "absolute" as const,
            top: box.y,
            width: fixed(box.width),
          },
        };
      }),
      gap: 0,
      layout: "column",
      paddingX: 0,
      paddingY: 0,
    },
    layoutItem: { height: fixed(size.height), width: fixed(size.width) },
    stateName: "Default",
    text: "Default",
  };
};

/** The frame with its layers as one stateful group, or as it was. */
const asVariants = (page: PageDesign): PageDesign | null => {
  if (variantRoot(page)) {
    return page;
  }
  if (page.concept.elements.length === 0) {
    return null;
  }
  const size = componentSize(page);
  const base = createConceptElement("group");
  const root: ReviewConceptElement = {
    ...base,
    group: {
      ...base.group,
      elements: [defaultVariant(page)],
      stateful: true,
    },
    text: page.component?.name ?? "Component",
  };
  // An instance adds a level around the group: it has to fit with that.
  if (!fitsInInstance([root])) {
    return null;
  }
  return {
    ...page,
    boxes: {
      [root.id]: { height: size.height, width: size.width, x: 0, y: 0 },
    },
    concept: { ...page.concept, elements: [root] },
  };
};

/** Whether the frame can take variants: its layers fit one more level. */
export const canHaveVariants = (page: PageDesign) =>
  asVariants(page) !== null &&
  (variantRoot(page)?.group.elements.length ?? 0) < MAX_SLOT_ELEMENTS;

/** The trigger a new state comes with: Hover from Default, Pressed from Hover. */
const triggerFor = (
  kind: NewVariant,
  triggers: StateTrigger[],
  to: number
): StateTrigger | null => {
  if (kind === "hover") {
    return { from: 0, on: "hover", to };
  }
  if (kind === "press") {
    const hover = triggers.find((t) => t.from === 0 && t.on === "hover");
    return { from: hover?.to ?? 0, on: "press", to };
  }
  return null;
};

/**
 * The frame with one more variant, a copy of the Default one, and the id of
 * the new variant; null when the frame can't take one.
 */
export const addComponentVariant = (
  page: PageDesign,
  kind: NewVariant
): { page: PageDesign; variantId: string } | null => {
  const ready = asVariants(page);
  const root = ready && variantRoot(ready);
  if (!(ready && root) || root.group.elements.length >= MAX_SLOT_ELEMENTS) {
    return null;
  }
  const variants = root.group.elements;
  const taken = new Set(variants.map((v) => v.stateName));
  let name = NAMES[kind];
  for (let n = 2; taken.has(name); n += 1) {
    name = `${NAMES[kind]} ${n}`;
  }
  const variant = { ...freshIds(variants[0]), stateName: name };
  const to = variants.length;
  const trigger = triggerFor(kind, root.group.triggers ?? [], to);
  const triggers = cleanTriggers(
    [...(root.group.triggers ?? []), ...(trigger ? [trigger] : [])],
    to + 1
  );
  const next: ReviewConceptElement = {
    ...root,
    group: {
      ...root.group,
      elements: [...variants, variant],
      ...(triggers.length ? { triggers } : {}),
    },
  };
  return {
    page: { ...ready, concept: { ...ready.concept, elements: [next] } },
    variantId: variant.id,
  };
};

/** The names of a component's variants; empty when it has none. */
export const componentVariantNames = (page: PageDesign): string[] =>
  (variantRoot(page)?.group.elements ?? []).map(
    (variant, index) => variant.stateName?.trim() || `Variant ${index + 1}`
  );
