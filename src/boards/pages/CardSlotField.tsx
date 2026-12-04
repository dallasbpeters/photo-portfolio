import { useContext } from "react";
import { cleanSlot } from "../../../config/conceptSlots.js";
import type { FramerValue } from "../../../config/framerComponent.js";
import { cleanElement } from "../../../config/reviewConcept.js";
import { SlotFields } from "../../components/admin/ConceptSlotFields";
import { FramerBrandContext } from "./FramerImageField";

/**
 * A Stage Menu card's slot: any page component (cards, buttons, images,
 * groups…), laid out the slot's way (column, row or grid, gap, align,
 * padding). Its components sit at the top level, so a card in it keeps
 * slots of its own.
 */
export function CardSlotField({
  value,
  onChange,
}: {
  value: FramerValue | undefined;
  onChange: (v: FramerValue) => void;
}) {
  const kit = useContext(FramerBrandContext);
  const slot = cleanSlot(value ?? {}, -1, cleanElement);
  return (
    <SlotFields
      brandDoc={kit}
      depth={-1}
      label="Card slot"
      listLabel="In the card"
      onChange={(next) => onChange(JSON.parse(JSON.stringify(next)))}
      slot={slot}
    />
  );
}
