import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Input } from "../../components/ui/input";
import { ColorWell } from "../ColorWell";
import {
  type CanvasField,
  canvasFields,
  currentValue,
  withCanvasValue,
} from "./canvasComponentFields";
import { PageField } from "./PageFields";
import { PageSection } from "./PageSection";

/**
 * A canvas component's properties on a page layer, and in each of its
 * variants: the text, colors and pictures its component exposes, or, when
 * it exposes none, every layer's. A value is written into the layer's own
 * copy of the component, so Default and Hover can differ, and kept by field
 * (canvasValues), so it outlasts an edit to the component.
 */

export function PageCanvasPropFields({
  element,
  onChange,
  onEdit,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
  /** Opens the component itself; every copy follows. */
  onEdit?: (id: string) => void;
}) {
  const component = element.canvasComponent;
  if (element.kind !== "canvas" || !component) {
    return null;
  }
  const fields = canvasFields(component);
  // The value is kept by field too, so it stays when the component changes.
  const set = (field: CanvasField, value: string) =>
    onChange({
      canvasComponent: withCanvasValue(component, field.targets, value),
      canvasValues: { ...element.canvasValues, [field.id]: value },
    });
  return (
    <PageSection title="Component properties">
      {onEdit ? (
        <button
          className="page-builder__button"
          onClick={() => onEdit(element.id)}
          title="Open the component to change it; every copy follows"
          type="button"
        >
          Edit component
        </button>
      ) : null}
      {fields.length === 0 ? (
        <p className="page-builder__hint">
          This component has no text or colors to change.
        </p>
      ) : null}
      {fields.map((field) => {
        const value = currentValue(component, field);
        if (field.type === "color") {
          return (
            <PageField key={field.id} label={field.label}>
              <ColorWell
                bindPalette
                label={field.label}
                onChange={(next) => set(field, next)}
                value={value || "#000000"}
              />
            </PageField>
          );
        }
        return (
          <PageField key={field.id} label={field.label}>
            <Input
              aria-label={field.label}
              onChange={(event) => set(field, event.target.value)}
              size="sm"
              tone="board"
              type={field.type === "image" ? "url" : "text"}
              value={value}
            />
          </PageField>
        );
      })}
    </PageSection>
  );
}
