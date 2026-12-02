import { mapChildren } from "../../../config/conceptSlots.js";
import { stepsOf, withStep } from "../../../config/conceptSteps.js";
import type {
  ReviewConcept,
  ReviewConceptElement,
} from "../../../config/reviewConcept.js";
import type { BrandComponent } from "../components/model";

/**
 * A component on a page is a copy taken when it was placed, so states and a
 * transition added to it afterwards (on the board, Edit component) never
 * reached the page. Each copy here takes its component's current states;
 * its layers stay the page's own, since its props may have changed them.
 * The same concept comes back when every copy is already current.
 */
export const withLiveMotion = (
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
      const { motion } = current.placement;
      if (
        JSON.stringify(motion ?? null) !==
        JSON.stringify(own.placement.motion ?? null)
      ) {
        changed = true;
        next = {
          ...element,
          canvasComponent: { ...own, placement: motion ? { motion } : {} },
        };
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
