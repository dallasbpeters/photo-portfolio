import type {
  InstanceOverride,
  PageComponentInfo,
} from "./componentInstance.js";
import { remapTriggerElements } from "./componentTriggers.js";
import { createConceptElement } from "./conceptDefaults.js";
import {
  type ConceptSlot,
  MAX_GROUP_DEPTH,
  MAX_SLOT_ELEMENTS,
  mapChildren,
} from "./conceptSlots.js";
import { stepsOf } from "./conceptSteps.js";
import { boxOf, type PageDesign } from "./pageDesign.js";
import { remapInteractions } from "./pageInteractions.js";
import type { ReviewConceptElement } from "./reviewConcept.js";
import { mapSectionElements } from "./sectionElements.js";

/**
 * Site components, as Framer has them: a frame on the board marked as a
 * component is the main copy, and any page can hold instances of it. An
 * instance is a group that carries a copy of the component's layers, laid
 * out where they sit in the component. Editing the component copies it into
 * every instance again (syncInstances), so pages stay self-contained: the
 * board, the review and the published site draw them with nothing to look up.
 *
 * Each instance can change a layer's text or hide it. Those overrides are
 * kept by the component layer's id, so they survive the component changing.
 */

export interface SiteComponent {
  id: string;
  info: PageComponentInfo;
  page: PageDesign;
}

/** A short, stable id for a component layer as it appears in one instance. */
export const instanceChildId = (instanceId: string, childId: string) => {
  // Two polynomial hashes modulo a prime, so the same instance and layer
  // always meet the same id and different ones practically never collide.
  const key = `${instanceId}/${childId}`;
  const hash = (base: number) => {
    let h = 7;
    for (const char of key) {
      h = (h * base + (char.codePointAt(0) ?? 0)) % 2_147_483_647;
    }
    return h.toString(36);
  };
  return `i${hash(131)}${hash(257)}`;
};

/** Every component frame on the board, by frame id. */
export const siteComponentsOf = (
  items: readonly { config?: Record<string, unknown> | null; id: string }[]
): SiteComponent[] =>
  items.flatMap((item) => {
    const page = item.config?.pageDesign as PageDesign | undefined;
    return page?.version === 1 && page.component
      ? [{ id: item.id, info: page.component, page }]
      : [];
  });

type OverrideOf = (layerId: string) => InstanceOverride | undefined;

const copyLayer = (
  element: ReviewConceptElement,
  instance: ReviewConceptElement,
  overrideOf: OverrideOf,
  rootId?: string
): ReviewConceptElement => {
  const override = overrideOf(element.id);
  const shown = (list: ReviewConceptElement[]) =>
    list.filter((child) => !overrideOf(child.id)?.hidden);
  // Hidden layers leave a group and a card's or panel's slots alike.
  const slots =
    element.slots &&
    (Object.fromEntries(
      Object.entries(element.slots).map(([name, slot]) => [
        name,
        slot ? { ...slot, elements: shown(slot.elements) } : slot,
      ])
    ) as typeof element.slots);
  const variant = instance.instance?.variant;
  return mapChildren(
    {
      ...element,
      ...(slots ? { slots } : {}),
      ...(element.group
        ? {
            group: {
              ...element.group,
              ...(element.group.triggers
                ? {
                    triggers: remapTriggerElements(
                      element.group.triggers,
                      (id) => instanceChildId(instance.id, id)
                    ),
                  }
                : {}),
              ...(element.group.interactions
                ? {
                    interactions: remapInteractions(
                      element.group.interactions,
                      (id) => instanceChildId(instance.id, id)
                    ),
                  }
                : {}),
              elements: shown(element.group.elements),
              // The instance's chosen variant is where it starts.
              ...(element.id === rootId &&
              variant !== undefined &&
              variant < element.group.elements.length
                ? { initialState: variant }
                : {}),
            },
          }
        : {}),
      id: instanceChildId(instance.id, element.id),
      ...(override?.text === undefined ? {} : { text: override.text }),
    },
    (child) => copyLayer(child, instance, overrideOf)
  );
};

/**
 * A component with variants: its frame holds one stateful group, and each of
 * that group's children is a variant (Default, Hover, Pressed...), with the
 * group's triggers moving between them.
 */
export const variantRoot = (
  page: PageDesign
): (ReviewConceptElement & { group: ConceptSlot }) | null => {
  const [root, ...rest] = page.concept.elements;
  return root?.group?.stateful && rest.length === 0
    ? (root as ReviewConceptElement & { group: ConceptSlot })
    : null;
};

/** The children of a layer in a fixed order, so two copies line up. */
const childrenOf = (element: ReviewConceptElement) => [
  ...Object.values(element.slots ?? {}).flatMap((slot) => slot?.elements ?? []),
  ...(element.group?.elements ?? []),
];

/**
 * For each layer of a later variant, the layer in the same place in the
 * first one. Variants start as copies of each other, so an override set on
 * the Default variant's label reaches the Hover variant's label too.
 */
export const variantAliases = (page: PageDesign): Map<string, string> => {
  const aliases = new Map<string, string>();
  const root = variantRoot(page);
  const [first, ...others] = root?.group.elements ?? [];
  const pair = (layer: ReviewConceptElement, base: ReviewConceptElement) => {
    aliases.set(layer.id, base.id);
    const kids = childrenOf(base);
    childrenOf(layer).forEach((child, index) => {
      if (kids[index]) {
        pair(child, kids[index]);
      }
    });
  };
  for (const other of others) {
    pair(other, first);
  }
  return aliases;
};

/** The component's layers as an instance holds them, placed where they sit. */
export const instanceLayers = (
  instance: ReviewConceptElement,
  component: PageDesign
): ReviewConceptElement[] => {
  const overrides = instance.instance?.overrides ?? {};
  const aliases = variantAliases(component);
  const rootId = variantRoot(component)?.id;
  const overrideOf: OverrideOf = (id) => {
    const base = aliases.get(id);
    return overrides[id] ?? (base === undefined ? undefined : overrides[base]);
  };
  return component.concept.elements
    .map((element, index) => ({ element, index }))
    .filter(({ element }) => !overrideOf(element.id)?.hidden)
    .slice(0, MAX_SLOT_ELEMENTS)
    .map(({ element, index }) => {
      const box = boxOf(component, element.id, index);
      return {
        ...copyLayer(element, instance, overrideOf, rootId),
        layoutItem: {
          height: { mode: "fixed" as const, value: box.height },
          left: box.x,
          position: "absolute" as const,
          top: box.y,
          width: { mode: "fixed" as const, value: box.width },
        },
      };
    });
};

/** How many levels of layers an element holds, itself included. */
export const layerDepth = (element: ReviewConceptElement): number =>
  1 +
  Math.max(
    0,
    ...[
      ...(element.group?.elements ?? []),
      ...Object.values(element.slots ?? {}).flatMap(
        (slot) => slot?.elements ?? []
      ),
    ].map(layerDepth)
  );

/**
 * Whether these root layers fit in one instance as they are: no more than a
 * group holds, and none so deep that one more level would cut it off.
 */
export const fitsInInstance = (roots: readonly ReviewConceptElement[]) =>
  roots.length > 0 &&
  roots.length <= MAX_SLOT_ELEMENTS &&
  roots.every((root) => layerDepth(root) < MAX_GROUP_DEPTH);

/** A component's size: the room its layers take from the frame's corner. */
export const componentSize = (page: PageDesign) => {
  const boxes = page.concept.elements.map((element, index) =>
    boxOf(page, element.id, index)
  );
  return {
    height: Math.max(1, ...boxes.map((box) => box.y + box.height)),
    width: Math.max(1, ...boxes.map((box) => box.x + box.width)),
  };
};

/** A new instance of a component, filled and ready to place. */
export const createInstance = (
  component: SiteComponent,
  id: string
): ReviewConceptElement => {
  const base = createConceptElement("group");
  const instance: ReviewConceptElement = {
    ...base,
    id,
    instance: { of: component.id },
    text: component.info.name,
  };
  return withLayers(instance, component);
};

const withLayers = (
  instance: ReviewConceptElement,
  component: SiteComponent,
  /** Inside a group: sized by the component, as the page box sizes a root. */
  nested = false
): ReviewConceptElement => {
  const size = componentSize(component.page);
  return {
    ...instance,
    group: {
      ...(instance.group ?? { elements: [] }),
      clip: true,
      elements: instanceLayers(instance, component.page),
      gap: 0,
      interactions: remapInteractions(component.page.interactions, (id) =>
        instanceChildId(instance.id, id)
      ),
      layout: "column",
      paddingX: 0,
      paddingY: 0,
    },
    ...(nested && !instance.layoutItem?.width
      ? {
          layoutItem: {
            ...instance.layoutItem,
            height: { mode: "fixed", value: size.height },
            width: { mode: "fixed", value: size.width },
          },
        }
      : {}),
  };
};

/**
 * The page with every instance refilled from its component as it is now.
 * Instances of a component that is gone keep the layers they last had.
 */
export const syncInstances = (
  page: PageDesign,
  components: readonly SiteComponent[]
): PageDesign => {
  const byId = new Map(components.map((c) => [c.id, c]));
  const refill = (
    element: ReviewConceptElement,
    depth: number
  ): ReviewConceptElement => {
    const component = element.instance && byId.get(element.instance.of);
    if (component && depth < MAX_GROUP_DEPTH) {
      return withLayers(element, component, depth > 0);
    }
    return mapChildren(element, (child) => refill(child, depth + 1));
  };
  const elements = (list: ReviewConceptElement[]) =>
    list.map((element) => refill(element, 0));
  const steps = stepsOf(page.concept);
  // An instance in a section's slot (one the CMS repeats too) is refilled
  // as one on the canvas is.
  const inSections = (page.sections ?? []).some((section) => {
    let found = false;
    mapSectionElements(section, (element) => {
      found ||= hasInstance([element]);
      return element;
    });
    return found;
  });
  if (!(inSections || steps.some((step) => hasInstance(step.elements)))) {
    return page;
  }
  return {
    ...page,
    ...(inSections && page.sections
      ? {
          sections: page.sections.map((section) =>
            mapSectionElements(section, (element) => refill(element, 0))
          ),
        }
      : {}),
    concept: {
      ...page.concept,
      elements: elements(page.concept.elements),
      ...(page.concept.steps
        ? {
            steps: page.concept.steps.map((step) => ({
              ...step,
              elements: elements(step.elements),
            })),
          }
        : {}),
    },
  };
};

const hasInstance = (list: ReviewConceptElement[]): boolean =>
  list.some(
    (element) =>
      Boolean(element.instance) ||
      hasInstance([
        ...(element.group?.elements ?? []),
        ...Object.values(element.slots ?? {}).flatMap((slot) => slot.elements),
      ])
  );

/** Which components a page uses, so a change to one finds its pages. */
export const usesComponent = (page: PageDesign, componentId: string) =>
  stepsOf(page.concept).some((step) =>
    JSON.stringify(step.elements).includes(`"of":"${componentId}"`)
  );
