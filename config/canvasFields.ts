import {
  FIELDS_OF,
  fieldValue,
  withField,
} from "../src/boards/components/fields.js";
import type {
  BrandComponent,
  ComponentProp,
  PropTarget,
} from "../src/boards/components/model.js";

/**
 * Every layer field a property sets (model.ts targetsOf), here so the
 * server (liveSite.ts, through the Sanity sync) loads no board code.
 */
const targetsOf = (prop: ComponentProp): PropTarget[] => [
  { field: prop.field, lid: prop.lid },
  ...(prop.more ?? []),
];

/**
 * A canvas component's editable fields: the text, colors and pictures its
 * component exposes, or, when it exposes none, every layer's. Shared by the
 * inspector (PageCanvasPropFields, CanvasPropFields) and the Sanity sync
 * (sanityElements.ts), so both name the same fields.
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
