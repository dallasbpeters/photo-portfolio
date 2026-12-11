import type { PageCms } from "./cmsBinding.js";
import { everyElement } from "./conceptSlots.js";
import type { PageDesign } from "./pageDesign.js";
import type { ReviewConceptElement } from "./reviewConcept.js";
import { mapSectionElements } from "./sectionElements.js";

/**
 * A component's states (Default, Hover, Pressed) are copies of its layers.
 * What reads the CMS is set on the Default state's layers, so pointing at a
 * card showed its Hover copy's designed words in place of the item's. Each
 * later state's layer reads what the layer in the same place in the first
 * state reads, unless it was connected on its own.
 */

/** A layer's children in a fixed order, so two copies line up. */
const childrenOf = (element: ReviewConceptElement) => [
  ...Object.values(element.slots ?? {}).flatMap((slot) => slot?.elements ?? []),
  ...(element.group?.elements ?? []),
];

/** Each later state's layer id, with the first state's layer it copies. */
const stateAliases = (page: PageDesign): Map<string, string> => {
  const aliases = new Map<string, string>();
  const pair = (layer: ReviewConceptElement, base: ReviewConceptElement) => {
    aliases.set(layer.id, base.id);
    const kids = childrenOf(base);
    childrenOf(layer).forEach((child, index) => {
      const twin = kids[index];
      if (twin) {
        pair(child, twin);
      }
    });
  };
  const tops: ReviewConceptElement[] = [...page.concept.elements];
  for (const section of page.sections ?? []) {
    mapSectionElements(section, (element) => {
      tops.push(element);
      return element;
    });
  }
  for (const element of everyElement(tops)) {
    if (element.group?.stateful) {
      const [first, ...others] = element.group.elements;
      for (const other of first ? others : []) {
        pair(other, first as ReviewConceptElement);
      }
    }
  }
  return aliases;
};

/** The page's CMS connections, each reaching its layer's copies in later states. */
export const withStateAliases = (cms: PageCms, page: PageDesign): PageCms => {
  const aliases = stateAliases(page);
  if (aliases.size === 0) {
    return cms;
  }
  const bindings = { ...cms.bindings };
  const props = { ...cms.props };
  const links = { ...cms.links };
  for (const [id, base] of aliases) {
    const binding = cms.bindings[base];
    if (binding && !bindings[id]) {
      bindings[id] = binding;
    }
    const own = cms.props?.[base];
    if (own && !props[id]) {
      props[id] = own;
    }
    const link = cms.links?.[base];
    if (link && !links[id]) {
      links[id] = link;
    }
  }
  return {
    ...cms,
    bindings,
    ...(cms.props ? { props } : {}),
    ...(cms.links ? { links } : {}),
  };
};
