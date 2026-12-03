import { mapChildren } from "../../../config/conceptSlots.js";
import { stepsOf, withStep } from "../../../config/conceptSteps.js";
import { cleanReviewCanvasComponent } from "../../../config/reviewCanvasComponent.js";
import type {
  ReviewConcept,
  ReviewConceptElement,
} from "../../../config/reviewConcept.js";
import type { BrandComponent } from "../components/model";
import {
  canvasFields,
  currentValue,
  withCanvasValue,
} from "./canvasComponentFields";

/**
 * The values a copy set in the inspector, by field. A copy placed before
 * they were kept apart has them worked out once: a field whose value differs
 * from the component's was set on the page.
 */
const valuesOf = (
  element: ReviewConceptElement,
  own: BrandComponent,
  current: BrandComponent
): Record<string, string> => {
  if (element.canvasValues) {
    return element.canvasValues;
  }
  const values: Record<string, string> = {};
  for (const field of canvasFields(current)) {
    const mine = currentValue(own, field);
    if (mine && mine !== currentValue(current, field)) {
      values[field.id] = mine;
    }
  }
  return values;
};

/** The component as it is now, with the page's own values on it. */
const followed = (
  current: BrandComponent,
  values: Record<string, string>
): BrandComponent => {
  let next = current;
  for (const field of canvasFields(current)) {
    const value = values[field.id];
    if (value !== undefined) {
      next = withCanvasValue(next, field.targets, value);
    }
  }
  return next;
};

/**
 * A component on a page is a copy taken when it was placed. Each copy here
 * follows its component as it is now (on the board, Edit component): its
 * layers, size, properties and states. What the page set on the copy in the
 * inspector stays. The same concept comes back when every copy is current.
 */
export const withLiveComponents = (
  concept: ReviewConcept,
  live: BrandComponent[]
): ReviewConcept => {
  if (live.length === 0) {
    return concept;
  }
  const byId = new Map(live.map((c) => [c.id, c]));
  let changed = false;
  const follow = (element: ReviewConceptElement): ReviewConceptElement => {
    const own = element.canvasComponent;
    const current = own ? byId.get(own.id) : undefined;
    let next = element;
    if (own && current) {
      const values = valuesOf(element, own, current);
      // Stored as a page stores it, so an unchanged copy compares equal.
      const now = cleanReviewCanvasComponent(followed(current, values)) ?? own;
      if (
        !element.canvasValues ||
        JSON.stringify(now) !== JSON.stringify(own)
      ) {
        changed = true;
        next = { ...element, canvasComponent: now, canvasValues: values };
      }
    }
    return mapChildren(next, follow);
  };
  const result = stepsOf(concept).reduce(
    (acc, step, index) =>
      withStep(acc, index, { ...step, elements: step.elements.map(follow) }),
    concept
  );
  return changed ? result : concept;
};
