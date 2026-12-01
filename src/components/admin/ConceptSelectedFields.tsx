import { useId } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  type ConceptSelected,
  SELECTED_LOOKS,
  type SelectedLook,
} from "../../../config/conceptSelected.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Checkbox } from "../ui/checkbox";
import { ConceptField, ConceptGroup, ConceptSelect } from "./ConceptControls";
import { ConceptColorField } from "./ReviewConceptBrand";

const LOOK_LABELS: Record<SelectedLook, string> = {
  fill: "Fill",
  inset: "Inset pill",
};

const WEIGHTS = [
  { label: "Regular", value: "400" },
  { label: "Medium", value: "500" },
  { label: "Semibold", value: "600" },
  { label: "Bold", value: "700" },
];

/**
 * A button group used to switch views: turn on Selectable, then how the
 * selected segment looks (a kit style setting) and which one it is (this
 * instance's).
 */
export function ConceptSelectedFields({
  brandDoc,
  canEditLook,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  canEditLook: boolean;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  const id = useId();
  const { selected } = element;
  const set = (patch: Partial<ConceptSelected>) =>
    onChange({ selected: { look: "fill", ...selected, ...patch } });
  const items = element.slots?.body?.elements ?? [];
  return (
    <ConceptGroup name="Selected item">
      {canEditLook ? (
        <label className="review-concepts__check" htmlFor={id}>
          <Checkbox
            checked={Boolean(selected)}
            id={id}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? { selected: { fontWeight: 600, look: "fill" } }
                  : { selected: undefined, selectedIndex: undefined }
              )
            }
          />
          <span>Selectable (one segment is selected)</span>
        </label>
      ) : null}
      {selected ? (
        <>
          <ConceptField label="Selected" wide>
            <ConceptSelect
              label="Which segment is selected"
              onChange={(value) => onChange({ selectedIndex: Number(value) })}
              options={items.map((item, i) => ({
                label: item.text.trim() || `Item ${i + 1}`,
                value: String(i),
              }))}
              value={String(
                Math.min(element.selectedIndex ?? 0, items.length - 1)
              )}
            />
          </ConceptField>
          {canEditLook ? (
            <>
              <ConceptField label="Look" wide>
                <ConceptSelect
                  label="How the selected segment looks"
                  onChange={(value) => set({ look: value as SelectedLook })}
                  options={SELECTED_LOOKS.map((look) => ({
                    label: LOOK_LABELS[look],
                    value: look,
                  }))}
                  value={selected.look}
                />
              </ConceptField>
              <ConceptField label="Weight" wide>
                <ConceptSelect
                  label="Selected text weight"
                  onChange={(value) =>
                    set({
                      fontWeight: Number(
                        value
                      ) as ConceptSelected["fontWeight"],
                    })
                  }
                  options={WEIGHTS}
                  value={String(selected.fontWeight ?? 600)}
                />
              </ConceptField>
              <ConceptColorField
                allowNone
                ariaLabel="selected segment fill"
                brandDoc={brandDoc}
                label="Fill"
                onChange={(background) => set({ background })}
                value={selected.background ?? "transparent"}
              />
              <ConceptColorField
                ariaLabel="selected segment text and icon color"
                brandDoc={brandDoc}
                label="Text and icon"
                onChange={(color) => set({ color })}
                value={selected.color ?? element.color}
              />
              <ConceptColorField
                allowNone
                ariaLabel="selected segment border"
                brandDoc={brandDoc}
                label="Border"
                onChange={(borderColor) => set({ borderColor })}
                value={selected.borderColor ?? "transparent"}
              />
            </>
          ) : null}
        </>
      ) : null}
    </ConceptGroup>
  );
}
