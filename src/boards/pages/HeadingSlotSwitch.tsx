import { useId } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { createConceptElement } from "../../../config/conceptDefaults.js";
import type { ConceptSlot } from "../../../config/conceptSlots.js";
import { SlotFields } from "../../components/admin/ConceptSlotFields";
import { Checkbox } from "../../components/ui/checkbox";

/**
 * Under a heading's field: components in place of the heading (a logo for
 * the words), in a slot of the heading's own, so the section's or
 * chapter's slot (its cards) stays where it is. Turned on, it starts with
 * the kit's logo; its components are listed here, under the switch.
 */
export function HeadingSlotSwitch({
  brandDoc,
  onChange,
  slot,
}: {
  brandDoc?: BrandKitDoc | null;
  /** The heading slot, or undefined to draw the heading's words again. */
  onChange: (slot: ConceptSlot | undefined) => void;
  slot: ConceptSlot | undefined;
}) {
  const id = useId();
  const on = Boolean(slot?.elements.length);
  return (
    <div className="page-builder__field heading-slot">
      <label className="review-concepts__check" htmlFor={id}>
        <Checkbox
          checked={on}
          id={id}
          onChange={(event) =>
            onChange(
              event.target.checked
                ? { elements: [createConceptElement("logo", brandDoc)] }
                : undefined
            )
          }
        />
        Components in place of the heading
      </label>
      {on && slot ? (
        <SlotFields
          brandDoc={brandDoc}
          depth={-1}
          label="Heading slot"
          listLabel="In place of the heading"
          onChange={(next) => onChange(next.elements.length ? next : undefined)}
          placeable={false}
          slot={slot}
        />
      ) : null}
    </div>
  );
}
