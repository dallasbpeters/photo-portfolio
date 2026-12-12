import { type ReactNode, useId } from "react";
import type {
  ConceptSlot,
  ConceptSlotName,
  LeadPlace,
  SlotPlace,
  SlotStyleField,
} from "../../../config/conceptSlots.js";
import { Checkbox } from "../ui/checkbox";
import { ComponentStateFields } from "./ComponentStateFields";
import { ConceptField, ConceptGroup, ConceptSelect } from "./ConceptControls";
import { SlotLayoutPopover, slotLayoutSummary } from "./SlotLayoutPopover";

const AFTER = "after";

/** Where a section's slot sits among its words (ConceptSlot place). */
const SLOT_PLACE_OPTIONS = [
  { label: "After the words", value: AFTER },
  { label: "Before the words", value: "before" },
];

/** A section's own slot (depth -1): where it sits among the words. */
function SlotPlaceField({
  group,
  label,
  name,
  section,
  set,
  slot,
}: {
  group: boolean;
  label: string;
  name: ConceptSlotName;
  section: boolean;
  set: (patch: Partial<ConceptSlot>) => void;
  slot: ConceptSlot;
}) {
  if (!section || group || name !== "body") {
    return null;
  }
  return (
    <ConceptField label="Place" wide>
      <ConceptSelect
        label={`${label} place`}
        onChange={(place) =>
          set({ place: place === AFTER ? undefined : (place as SlotPlace) })
        }
        options={SLOT_PLACE_OPTIONS}
        value={slot.place ?? AFTER}
      />
    </ConceptField>
  );
}

/** Where a header's title sits against its items (ConceptSlot leadPlace). */
const LEAD_PLACE_OPTIONS = [
  { label: "Beside the items", value: "beside" },
  { label: "Under the items", value: "below" },
  { label: "Over the items", value: "above" },
];

/** A slot's own settings: its states, width, layout and place. */
export function SlotOwnFields({
  children,
  depth,
  elsewhere,
  group,
  label,
  name,
  placeable,
  set,
  show,
  slot,
}: {
  /** The slot's layout controls, shown in its popover. */
  children: ReactNode;
  depth: number;
  /** Its stack is set in the page builder's own section. */
  elsewhere: boolean;
  group: boolean;
  label: string;
  name: ConceptSlotName;
  placeable: boolean;
  set: (patch: Partial<ConceptSlot>) => void;
  show: (field: SlotStyleField) => boolean;
  slot: ConceptSlot;
}) {
  const fullId = useId();
  const layout = slot.layout ?? "column";
  return (
    <ConceptGroup compact name={label}>
      {group ? (
        <>
          <ComponentStateFields change={set} group={slot} />
          <label className="review-concepts__check" htmlFor={fullId}>
            <Checkbox
              checked={slot.full ?? false}
              id={fullId}
              onChange={(event) => set({ full: event.target.checked })}
            />
            <span>Full width</span>
          </label>
        </>
      ) : null}
      {elsewhere ? null : (
        <SlotLayoutPopover
          label={label}
          summary={slotLayoutSummary(layout, slot)}
        >
          {children}
        </SlotLayoutPopover>
      )}
      {name === "header" && !group && show("leadPlace") ? (
        <ConceptField label="Title">
          <ConceptSelect
            label={`${label} title place`}
            onChange={(place) =>
              set({
                leadPlace:
                  place === "beside" ? undefined : (place as LeadPlace),
              })
            }
            options={LEAD_PLACE_OPTIONS}
            value={slot.leadPlace ?? "beside"}
          />
        </ConceptField>
      ) : null}
      <SlotPlaceField
        group={group}
        label={label}
        name={name}
        section={depth === -1 && placeable}
        set={set}
        slot={slot}
      />
    </ConceptGroup>
  );
}
