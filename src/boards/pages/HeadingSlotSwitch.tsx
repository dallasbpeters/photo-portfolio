import { useId } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { createConceptElement } from "../../../config/conceptDefaults.js";
import type { ConceptSlot } from "../../../config/conceptSlots.js";
import { Button } from "../../components/ui/button";
import { Checkbox } from "../../components/ui/checkbox";

/**
 * Under a heading's field: show the slot's components in its place (a logo
 * where the title was). The slot's Place says the same; this is it where
 * the heading is edited. Turned on with nothing in the slot, it offers the
 * kit's logo to start.
 */
export function HeadingSlotSwitch({
  brandDoc,
  onChange,
  slot,
}: {
  brandDoc?: BrandKitDoc | null;
  onChange: (slot: ConceptSlot) => void;
  slot: ConceptSlot | undefined;
}) {
  const id = useId();
  const current = slot ?? { elements: [] };
  const on = current.place === "heading";
  return (
    <div className="page-builder__field heading-slot">
      <label className="review-concepts__check" htmlFor={id}>
        <Checkbox
          checked={on}
          id={id}
          onChange={(event) => {
            const { place: _place, ...rest } = current;
            onChange(
              event.target.checked ? { ...rest, place: "heading" } : rest
            );
          }}
        />
        Show components in place of the heading
      </label>
      {on && current.elements.length === 0 ? (
        <Button
          onClick={() =>
            onChange({
              ...current,
              elements: [createConceptElement("logo", brandDoc)],
            })
          }
          size="xs"
          type="button"
          variant="outline"
        >
          Add the logo
        </Button>
      ) : null}
      {on ? (
        <p className="page-builder__hint">
          {current.elements.length
            ? "The slot's components stand here; the heading's words are kept for when you turn this off."
            : "Add a logo, or any component under the slot below."}
        </p>
      ) : null}
    </div>
  );
}
