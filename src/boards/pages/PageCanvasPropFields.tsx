import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Input } from "../../components/ui/input";
import { ColorWell } from "../ColorWell";
import { FIELDS_OF, fieldValue, withField } from "../components/fields";
import {
  type BrandComponent,
  type ComponentProp,
  type PropTarget,
  targetsOf,
} from "../components/model";
import { CanvasTextLayout } from "./CanvasTextLayout";
import { PageField } from "./PageFields";
import { PageSection } from "./PageSection";

/**
 * A canvas component's properties on a page layer, and in each of its
 * variants: the text, colors and pictures its component exposes, or, when
 * it exposes none, every layer's. A value is written into the layer's own
 * copy of the component, so Default and Hover can differ.
 */

export interface CanvasField {
  id: string;
  label: string;
  targets: PropTarget[];
  type: ComponentProp["type"];
}

const MAX_FIELDS = 24;

/**
 * A layer's name in field labels: none when it is the only one of its kind,
 * else its kind and place ("Text 2"). Not its words, which change as you
 * type them.
 */
const layerLabel = (component: BrandComponent, lid: string) => {
  const found = component.layers.find((layer) => layer.lid === lid);
  const same = component.layers.filter((layer) => layer.kind === found?.kind);
  if (!found || same.length < 2) {
    return "";
  }
  const kind = found.kind.charAt(0).toUpperCase() + found.kind.slice(1);
  return `${kind} ${same.indexOf(found) + 1} · `;
};

/** What the inspector edits on a canvas component. */
export const canvasFields = (component: BrandComponent): CanvasField[] => {
  if (component.props.length) {
    return component.props.slice(0, MAX_FIELDS).map((prop) => ({
      id: prop.id,
      label: prop.name,
      targets: targetsOf(prop),
      type: prop.type,
    }));
  }
  return component.layers
    .flatMap((layer) =>
      (FIELDS_OF[layer.kind] ?? [])
        .filter((f) => fieldValue(layer, f.field) !== undefined)
        .map((f) => ({
          id: `${layer.lid}:${f.field}`,
          label: `${layerLabel(component, layer.lid)}${f.label}`,
          targets: [{ field: f.field, lid: layer.lid }],
          type: f.type,
        }))
    )
    .slice(0, MAX_FIELDS);
};

/** The component with one field set on every layer it targets. */
export const withCanvasValue = (
  component: BrandComponent,
  targets: PropTarget[],
  value: string
): BrandComponent => ({
  ...component,
  layers: component.layers.map((layer) =>
    targets
      .filter((t) => t.lid === layer.lid)
      .reduce((next, t) => withField(next, t.field, value), layer)
  ),
  pageFields: [
    ...new Set([
      ...(component.pageFields ?? []),
      ...targets.map((t) => `${t.lid}:${t.field}`),
    ]),
  ],
});

/** What a field shows: its first layer's value. */
export const canvasFieldValue = (
  component: BrandComponent,
  field: CanvasField
) => {
  const [first] = field.targets;
  const layer = component.layers.find((l) => l.lid === first?.lid);
  return (layer && first ? fieldValue(layer, first.field) : undefined) ?? "";
};

export function PageCanvasPropFields({
  element,
  onChange,
  showTextLayout = true,
}: {
  element: ReviewConceptElement;
  showTextLayout?: boolean;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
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
