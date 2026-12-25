import { everyElement } from "./conceptSlots";
import { stepsOf } from "./conceptSteps";
import type { PageDesign } from "./pageDesign";
import type { PageInteractions } from "./pageInteractions";

/** The runtime uses one set of listeners for the page and its placed components. */
export function interactionsFor(
  page: PageDesign
): PageInteractions | undefined {
  const groups = stepsOf(page.concept).flatMap((step) =>
    everyElement(step.elements).flatMap((el) => el.group?.interactions ?? [])
  );
  if (!groups.length) {
    return page.interactions;
  }
  const all = page.interactions ? [page.interactions, ...groups] : groups;
  return {
    hidden: [...new Set(all.flatMap((data) => data.hidden ?? []))],
    rules: all.flatMap((data) => data.rules),
  };
}
