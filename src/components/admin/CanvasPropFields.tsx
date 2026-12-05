import { useState } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  canvasFields,
  canvasFieldValue,
  withCanvasValue,
} from "../../../config/canvasFields.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ConceptField, ConceptGroup } from "./ConceptControls";
import { ImagePickerDialog } from "./ImagePickerDialog";
import { ConceptColorField } from "./ReviewConceptBrand";
import { SlotFramerFields } from "./SlotFramerFields";

/** A picture property: its address, and the image picker to choose it. */
function CanvasPictureField({
  brandDoc,
  label,
  onChange,
  url,
}: {
  brandDoc?: BrandKitDoc | null;
  label: string;
  onChange: (url: string) => void;
  url: string;
}) {
  const [picking, setPicking] = useState(false);
  return (
    <ConceptField label={label} wide>
      <Input
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        placeholder="https://…"
        size="sm"
        type="url"
        value={url}
      />
      <Button
        aria-expanded={picking}
        onClick={() => setPicking(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        Choose image
      </Button>
      <ImagePickerDialog
        brandDoc={brandDoc}
        current={url || null}
        onClose={() => setPicking(false)}
        onPick={onChange}
        open={picking}
      />
    </ConceptField>
  );
}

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
        if (field.type === "image") {
          return (
            <CanvasPictureField
              brandDoc={brandDoc}
              key={field.id}
              label={field.label}
              onChange={set}
              url={value}
            />
          );
        }
        return (
          <ConceptField key={field.id} label={field.label} wide>
            <Input
              aria-label={field.label}
              onChange={(event) => set(event.target.value)}
              size="sm"
              type="text"
              value={value}
            />
          </ConceptField>
        );
      })}
    </ConceptGroup>
  );
}
