import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  canvasFields,
  canvasFieldValue,
  withCanvasValue,
} from "../../../config/canvasFields.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Input } from "../ui/input";
import { ConceptField, ConceptGroup } from "./ConceptControls";
import { ConceptColorField } from "./ReviewConceptBrand";
import { SlotFramerFields } from "./SlotFramerFields";

/**
 * A canvas component's properties where it sits in a slot (a card's, a
 * panel's, a group's): the same text, colors and pictures a page layer
 * shows (PageCanvasPropFields), written into this copy of the component.
 * A Framer component there shows its own fields (SlotFramerFields).
 */
export function CanvasPropFields({
  brandDoc,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  if (element.kind === "framer") {
    return (
      <SlotFramerFields
        brandDoc={brandDoc}
        element={element}
        onChange={onChange}
      />
    );
  }
  const component = element.canvasComponent;
  if (!component) {
    return null;
  }
  const fields = canvasFields(component);
  if (fields.length === 0) {
    return (
      <p className="brand-kit__hint">
        This component has no text or colors to change.
      </p>
    );
  }
  return (
    <ConceptGroup name="Component properties">
      {fields.map((field) => {
        const value = canvasFieldValue(component, field);
        const set = (next: string) =>
          onChange({
            canvasComponent: withCanvasValue(component, field.targets, next),
          });
        if (field.type === "color") {
          return (
            <ConceptColorField
              ariaLabel={field.label}
              brandDoc={brandDoc}
              key={field.id}
              label={field.label}
              onChange={set}
              value={value || "#000000"}
            />
          );
        }
        return (
          <ConceptField key={field.id} label={field.label} wide>
            <Input
              aria-label={field.label}
              onChange={(event) => set(event.target.value)}
              size="sm"
              type={field.type === "image" ? "url" : "text"}
              value={value}
            />
          </ConceptField>
        );
      })}
    </ConceptGroup>
  );
}
