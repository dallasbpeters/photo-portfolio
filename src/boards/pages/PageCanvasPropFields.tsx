import {
  type CanvasField,
  canvasFields,
  canvasFieldValue,
  withCanvasValue,
} from "../../../config/canvasFields.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Input } from "../../components/ui/input";
import { useActiveBrand } from "../brand/ActiveBrand";
import { ColorWell } from "../ColorWell";
import { CanvasTextLayout } from "./CanvasTextLayout";
import { FramerBrandContext, FramerImageField } from "./FramerImageField";
import { PageField } from "./PageFields";
import { PageSection } from "./PageSection";

/**
 * A canvas component's properties on a page layer, and in each of its
 * variants: the text, colors and pictures its component exposes, or, when
 * it exposes none, every layer's. A value is written into the layer's own
 * copy of the component, so Default and Hover can differ.
 */

export function PageCanvasPropFields({
  element,
  onChange,
  showTextLayout = true,
}: {
  element: ReviewConceptElement;
  showTextLayout?: boolean;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  // The active kit: its pictures in the image picker.
  const brandDoc = useActiveBrand()?.kit?.resolvedDoc ?? null;
  const component = element.canvasComponent;
  if (element.kind !== "canvas" || !component) {
    return null;
  }
  const fields = canvasFields(component);
  const set = (field: CanvasField, value: string) =>
    onChange({
      canvasComponent: withCanvasValue(component, field.targets, value),
    });
  return (
    <FramerBrandContext.Provider value={brandDoc}>
      <PageSection title="Component properties">
        {fields.length === 0 ? (
          <p className="page-builder__hint">
            This component has no text or colors to change.
          </p>
        ) : null}
        {showTextLayout ? (
          <CanvasTextLayout
            component={component}
            save={(canvasComponent) => onChange({ canvasComponent })}
          />
        ) : null}
        {fields.map((field) => {
          const value = canvasFieldValue(component, field);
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
          if (field.type === "image") {
            // A picture: its address, and the image picker (Studio, kit,
            // uploads) to choose it from.
            return (
              <FramerImageField
                key={field.id}
                label={field.label}
                onChange={(next) => set(field, next)}
                url={value}
              />
            );
          }
          return (
            <PageField key={field.id} label={field.label}>
              <Input
                aria-label={field.label}
                onChange={(event) => set(field, event.target.value)}
                size="sm"
                tone="board"
                type="text"
                value={value}
              />
            </PageField>
          );
        })}
      </PageSection>
    </FramerBrandContext.Provider>
  );
}
