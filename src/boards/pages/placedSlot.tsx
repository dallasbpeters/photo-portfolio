import type { ReactNode } from "react";
import type { ConceptSlot, SlotPlace } from "../../../config/conceptSlots.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Slot } from "../../components/review/ConceptSlotsView";

/**
 * A section's or Story chapter's slot, drawn where its place says
 * (ConceptSlot place): after the words when unset, before them, or in
 * place of the heading. Asked for one place, it is drawn only there;
 * nothing when it is empty.
 */
export const placed = (
  slot: ConceptSlot | undefined,
  at: SlotPlace | undefined,
  drawElement: (element: ReviewConceptElement) => ReactNode
): ReactNode =>
  slot?.elements.length && slot.place === at ? (
    <div className="site-section__slot" data-place={at}>
      <Slot draw={drawElement} name="body" slot={slot} />
    </div>
  ) : null;
