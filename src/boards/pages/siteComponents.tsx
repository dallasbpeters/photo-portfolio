import { createContext, useContext } from "react";
import type { InstanceOverride } from "../../../config/componentInstance.js";
import { everyElement, mapChildren } from "../../../config/conceptSlots.js";
import { withStep } from "../../../config/conceptSteps.js";
import {
  componentSize,
  createInstance,
  fitsInInstance,
  instanceChildId,
  type SiteComponent,
  syncInstances,
  variantRoot,
} from "../../../config/pageComponents.js";
import {
  boxOf,
  type PageBox,
  type PageDesign,
} from "../../../config/pageDesign.js";
import {
  cleanInteractions,
  remapInteractions,
} from "../../../config/pageInteractions.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import {
  mapSectionElements,
  patchSectionElement,
} from "../../../config/sectionElements.js";
import { newItemId } from "../io/newItemId";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/** What the board gives the page builder for site components. */
export interface SiteComponentsValue {
  components: SiteComponent[];
  /** Puts a new component frame on the board; returns its id. */
  create: (component: PageDesign) => string;
  /** Opens a component frame in the page builder. */
  open: (id: string) => void;
}

export const SiteComponentsContext = createContext<SiteComponentsValue | null>(
  null
);

export const useSiteComponents = () => useContext(SiteComponentsContext);

/** An insert tile's value for a site component: this, then its frame id. */
export const SITE_COMPONENT = "site-component:";

const COMPONENT_MIN = { height: 200, width: 320 };

/** The smallest box around the given boxes. */
const boundsOf = (boxes: PageBox[]): PageBox => {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    x,
    y,
  };
};

/** The instance the layer `id` is in, or is, with the component it copies. */
export const instanceAround = (
  elements: ReviewConceptElement[],
  components: readonly SiteComponent[],
  id: string | null
) => {
  if (!id) {
    return null;
  }
  for (const element of everyElement(elements)) {
    const component =
      element.instance &&
      components.find((each) => each.id === element.instance?.of);
    if (
      component &&
      (element.id === id ||
        everyElement(element.group?.elements ?? []).some((e) => e.id === id))
    ) {
      return { component, instance: element };
    }
  }
  return null;
};

/** Every top layer in the page's sections: slots, chapters, the Stage. */
const sectionTops = (page: PageDesign) => {
  const tops: ReviewConceptElement[] = [];
  for (const section of page.sections ?? []) {
    mapSectionElements(section, (element) => {
      tops.push(element);
      return element;
    });
  }
  return tops;
};

/** The component layers an instance can override: those with text. */
export const overridableLayers = (component: SiteComponent) => {
  // With variants, the Default variant's layers stand for all of them.
  const first = variantRoot(component.page)?.group.elements[0];
  return everyElement(first ? [first] : component.page.concept.elements).filter(
    (element) => element.kind !== "group"
  );
};

/**
 * The page builder's site component actions: make a component from the
 * selection, place one, change an instance's text and visibility, detach.
 */
export const useSiteComponentActions = (editor: Editor) => {
  const site = useSiteComponents();
  const { at, concept, elements, page, resolved, selection, step, write } =
    editor;
  if (!site) {
    return null;
  }
  const roots = elements.filter((el) => selection.includes(el.id));
  const writeElements = (
    next: ReviewConceptElement[],
    boxes: Record<string, PageBox> = page.boxes
  ) =>
    step &&
    write(
      syncInstances(
        {
          ...resolved,
          boxes,
          concept: withStep(concept, at, { ...step, elements: next }),
        },
        site.components
      )
    );
  const makeComponent = (name: string) => {
    if (!(step && fitsInInstance(roots))) {
      return;
    }
    const placed = roots.map((el) => ({
      box: boxOf(page, el.id, elements.indexOf(el)),
      el,
    }));
    const bounds = boundsOf(placed.map((p) => p.box));
    const boxes: Record<string, PageBox> = {};
    for (const { box, el } of placed) {
      boxes[el.id] = { ...box, x: box.x - bounds.x, y: box.y - bounds.y };
    }
    const sourceIds = new Set(everyElement(roots).map((el) => el.id));
    const interactions = cleanInteractions(resolved.interactions, sourceIds);
    const definition: PageDesign = {
      boxes,
      component: { name },
      concept: {
        ...concept,
        elements: roots,
        steps: undefined,
        title: name,
      },
      height: Math.max(COMPONENT_MIN.height, bounds.height),
      interactions,
      kitId: page.kitId,
      version: 1,
      width: Math.max(COMPONENT_MIN.width, bounds.width),
    };
    const id = site.create(definition);
    const component = {
      id,
      info: { name },
      page: definition,
    };
    const instance = createInstance(component, newItemId());
    const first = elements.indexOf(roots[0]);
    const next = elements.filter((el) => !roots.includes(el));
    next.splice(first, 0, instance);
    write({
      ...resolved,
      boxes: {
        ...page.boxes,
        [instance.id]: bounds,
      },
      concept: withStep(concept, at, { ...step, elements: next }),
      interactions: remapInteractions(
        {
          hidden: resolved.interactions?.hidden?.filter(
            (layerId) => !sourceIds.has(layerId)
          ),
          rules:
            resolved.interactions?.rules.filter(
              (rule) =>
                !(sourceIds.has(rule.source) && sourceIds.has(rule.target))
            ) ?? [],
        },
        (layerId) =>
          sourceIds.has(layerId)
            ? instanceChildId(instance.id, layerId)
            : layerId
      ),
    });
    editor.setSelected(instance.id);
  };
  const place = (componentId: string, point?: { x: number; y: number }) => {
    const component = site.components.find((c) => c.id === componentId);
    if (!(component && step)) {
      return;
    }
    const instance = createInstance(component, newItemId());
    const size = componentSize(component.page);
    writeElements([...elements, instance], {
      ...page.boxes,
      [instance.id]: {
        height: Math.min(size.height, page.height - 24),
        width: Math.min(size.width, page.width - 24),
        x: point?.x ?? 24,
        y: point?.y ?? 24,
      },
    });
    editor.setSelected(instance.id);
  };
  const changeInstance = (
    instanceId: string,
    change: (instance: ReviewConceptElement) => ReviewConceptElement
  ) => {
    const visit = (element: ReviewConceptElement): ReviewConceptElement =>
      element.id === instanceId ? change(element) : mapChildren(element, visit);
    if (!step) {
      return;
    }
    // On the canvas, or in a section's slot (one the CMS fills as well).
    write(
      syncInstances(
        {
          ...resolved,
          concept: withStep(concept, at, {
            ...step,
            elements: elements.map(visit),
          }),
          ...(resolved.sections
            ? {
                sections: patchSectionElement(
                  resolved.sections,
                  instanceId,
                  change
                ),
              }
            : {}),
        },
        site.components
      )
    );
  };
  const setOverride = (
    instanceId: string,
    layerId: string,
    patch: InstanceOverride | null
  ) =>
    changeInstance(instanceId, (instance) => {
      const overrides = { ...instance.instance?.overrides };
      const merged = Object.fromEntries(
        Object.entries({ ...overrides[layerId], ...patch }).filter(
          ([, value]) => value !== undefined
        )
      );
      if (patch === null || Object.keys(merged).length === 0) {
        delete overrides[layerId];
      } else {
        overrides[layerId] = merged;
      }
      return instance.instance
        ? { ...instance, instance: { ...instance.instance, overrides } }
        : instance;
    });
  const setVariant = (instanceId: string, variant: number | undefined) =>
    changeInstance(instanceId, (instance) =>
      instance.instance
        ? {
            ...instance,
            instance: {
              ...instance.instance,
              variant,
            },
          }
        : instance
    );
  const detach = (instanceId: string) =>
    changeInstance(instanceId, ({ instance: _gone, ...rest }) => rest);
  return {
    around: (id: string | null) =>
      instanceAround(
        [...elements, ...sectionTops(resolved)],
        site.components,
        id
      ),
    canMake: fitsInInstance(roots) && !editor.playing,
    components: site.components,
    detach,
    layerId: instanceChildId,
    makeComponent,
    open: site.open,
    place,
    setOverride,
    setVariant,
  };
};
