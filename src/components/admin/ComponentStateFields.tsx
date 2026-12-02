import { createContext, useContext } from "react";
import {
  initialState,
  stateLabel,
  stateNames,
  usesNamedStates,
} from "../../../config/componentStates.js";
import { createConceptElement } from "../../../config/conceptDefaults.js";
import { layerText } from "../../../config/conceptKinds.js";
import type { ConceptSlot } from "../../../config/conceptSlots.js";
import { MAX_SLOT_ELEMENTS } from "../../../config/conceptSlots.js";
import { freshIds } from "../../../config/conceptSteps.js";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ConceptField, ConceptSelect } from "./ConceptControls";

/** True where another panel already edits variants, as the page builder's
 * Variants section does; then a stateful group shows only its switch back. */
export const VariantsEditedElsewhere = createContext(false);

export function ComponentStateFields({
  group,
  change,
}: {
  group: ConceptSlot;
  change: (patch: Partial<ConceptSlot>) => void;
}) {
  const add = () => {
    const last = group.elements.at(-1);
    const state = last ? freshIds(last) : createConceptElement("text");
    change({
      elements: [
        ...group.elements,
        { ...state, stateName: `State ${group.elements.length + 1}` },
      ],
    });
  };
  const elsewhere = useContext(VariantsEditedElsewhere) && group.stateful;
  return (
    <>
      <div className="component-state__toggle">
        <Button
          aria-pressed={Boolean(group.stateful)}
          onClick={() =>
            change(
              group.stateful
                ? { disclosureLabel: undefined, stateful: false }
                : {
                    disclosureLabel: undefined,
                    initialState: 0,
                    stateful: true,
                  }
            )
          }
          type="button"
        >
          {group.stateful ? "Use as layout group" : "Make stateful component"}
        </Button>
      </div>
      {!group.stateful && (
        <ConceptField label="Collapsible row label">
          <Input
            aria-label="Collapsible row label"
            maxLength={120}
            onChange={(event) =>
              change({ disclosureLabel: event.target.value })
            }
            placeholder="Row label"
            value={group.disclosureLabel ?? ""}
          />
        </ConceptField>
      )}
      {group.stateful === true && !elsewhere && (
        <ConceptField label="Component state">
          <ConceptSelect
            label="Component state"
            onChange={(value) => change({ initialState: Number(value) })}
            options={stateNames(group).map((label, index) => ({
              label,
              value: String(index),
            }))}
            value={String(initialState(group))}
          />
        </ConceptField>
      )}
      {group.stateful && !elsewhere && !usesNamedStates(group) && (
        <Button
          disabled={!group.elements.length}
          onClick={() =>
            change({
              disclosureLabel: undefined,
              elements: group.elements.map((child, i) => ({
                ...child,
                stateName:
                  child.stateName?.trim() ||
                  layerText(child) ||
                  stateLabel(child, i),
              })),
            })
          }
          type="button"
        >
          Use children as separate variants
        </Button>
      )}
      {usesNamedStates(group) && !elsewhere ? (
        <>
          {group.elements.map((child, index) => (
            <ConceptField key={child.id} label={`State ${index + 1} name`}>
              <Input
                aria-label={`State ${index + 1} name`}
                maxLength={64}
                onChange={(event) =>
                  change({
                    elements: group.elements.map((el) =>
                      el.id === child.id
                        ? { ...el, stateName: event.target.value }
                        : el
                    ),
                  })
                }
                placeholder={stateLabel(child, index)}
                value={child.stateName ?? ""}
              />
            </ConceptField>
          ))}
          <Button
            disabled={group.elements.length >= MAX_SLOT_ELEMENTS}
            onClick={add}
            type="button"
          >
            Add component state
          </Button>
        </>
      ) : null}
    </>
  );
}
