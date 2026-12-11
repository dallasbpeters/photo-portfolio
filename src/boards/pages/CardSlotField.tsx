import { useContext } from "react";
import { cleanSlot } from "../../../config/conceptSlots.js";
import type { FramerValue } from "../../../config/framerComponent.js";
import { cleanElement } from "../../../config/reviewConcept.js";
import {
  SLOTTABLE_DESIGNS,
  sectionAsGroup,
} from "../../../config/sectionAsGroup.js";
import type { SectionDesignId } from "../../../config/sectionDesigns.js";
import { SlotFields } from "../../components/admin/ConceptSlotFields";
import { FramerBrandContext } from "./FramerImageField";
import { PageSelect } from "./PageFields";

/**
 * A Stage Menu card's slot: any page component (cards, buttons, images,
 * groups…), laid out the slot's way (column, row or grid, gap, align,
 * padding). Its components sit at the top level, so a card in it keeps
 * slots of its own.
 */
export function CardSlotField({
  label = "Card slot",
  value,
  onChange,
}: {
  label?: string;
  value: FramerValue | undefined;
  onChange: (v: FramerValue) => void;
}) {
  const kit = useContext(FramerBrandContext);
  const slot = cleanSlot(value ?? {}, -1, cleanElement);
  const save = (next: typeof slot) =>
    onChange(JSON.parse(JSON.stringify(next)));
  return (
    <>
      <SlotFields
        brandDoc={kit}
        depth={-1}
        label={label}
        listLabel={label === "Card slot" ? "In the card" : "In the slot"}
        onChange={save}
        // A card's slot sits among its words; the menu's slots have none.
        placeable={label === "Card slot"}
        slot={slot}
      />
      {/* A whole section, as one group: its words and its parts. */}
      <PageSelect
        label="Add a section"
        onChange={(design) => {
          if (design !== NONE) {
            save({
              ...slot,
              elements: [
                ...slot.elements,
                ...sectionAsGroup(
                  design as Exclude<SectionDesignId, "blank">,
                  kit
                ),
              ],
            });
          }
        }}
        options={[
          { label: "Pick a section design", value: NONE },
          ...SLOTTABLE_DESIGNS.map((d) => ({
            label: d.label,
            value: d.id,
          })),
        ]}
        value={NONE}
      />
    </>
  );
}

const NONE = "__none";
