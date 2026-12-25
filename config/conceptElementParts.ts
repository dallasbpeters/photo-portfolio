import { cleanFocus, takesFocus } from "./conceptFocus.ts";
import { cleanTooltip } from "./conceptTooltip.ts";
import type {
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "./reviewConcept.ts";

/** A tooltip attached to a component; a tooltip has none of its own. */
export const cleanAttachedTooltip = (
  raw: Partial<ReviewConceptElement>,
  kind: ReviewConceptElementKind
) => {
  const tooltip = kind === "tooltip" ? undefined : cleanTooltip(raw.tooltip);
  return tooltip ? { tooltip } : {};
};

/** A component's focus ring, for the kinds that take focus. */
export const cleanElementFocus = (
  raw: Partial<ReviewConceptElement>,
  kind: ReviewConceptElementKind
) => {
  const focus = takesFocus(kind) ? cleanFocus(raw.focus) : undefined;
  return focus ? { focus } : {};
};
