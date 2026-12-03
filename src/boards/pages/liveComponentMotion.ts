import { mapChildren } from "../../../config/conceptSlots.js";
import { stepsOf, withStep } from "../../../config/conceptSteps.js";
import { cleanReviewCanvasComponent } from "../../../config/reviewCanvasComponent.js";
import type {
  ReviewConcept,
  ReviewConceptElement,
} from "../../../config/reviewConcept.js";
import { normalizeTextStyle } from "../../../config/textStyle.js";
import { FIELDS_OF, fieldValue, withField } from "../components/fields";
import {
  dimensionOf,
  layerDimensions,
  withDimension,
} from "../components/layerDimensions";
import type { BrandComponent } from "../components/model";

function withTextOverrides(
  layer: BrandComponent["layers"][number],
  previous: typeof layer,
  keys: Set<string>
) {
  let result = layer;
  for (const key of ["align", "direction"] as const) {
    if (keys.has(`${layer.lid}:${key}`)) {
      result = {
        ...result,
        textStyle: normalizeTextStyle({
          ...result.textStyle,
          [key]: previous.textStyle?.[key],
        }),
      };
    }
  }
  return result;
}

/** Preserve explicit instance fields while refreshing the definition.
 * Older placements have only a resolved copy, so preserve editable values that differ. */
const refreshCopy = (own: BrandComponent, live: BrandComponent) => {
  const master = cleanReviewCanvasComponent(live);
  if (!master) {
    return own;
  }
  const keys = new Set(own.pageFields);
  const old = new Map(own.layers.map((layer) => [layer.lid, layer]));
  const layers = master.layers.map((layer) => {
    const previous = old.get(layer.lid);
    if (!previous) {
      return layer;
    }
    let result = layer;
    for (const { field } of FIELDS_OF[layer.kind] ?? []) {
      const key = `${layer.lid}:${field}`;
      const value = fieldValue(previous, field);
      if (value === undefined) {
        continue;
      }
      if (!own.pageFields && value !== fieldValue(layer, field)) {
        keys.add(key);
      }
      if (keys.has(key)) {
        result = withField(result, field, value);
      }
    }
    result = withTextOverrides(result, previous, keys);
    for (const key of layerDimensions) {
      if (keys.has(`${layer.lid}:${key}`)) {
        result = withDimension(result, key, dimensionOf(previous, key));
      }
    }
    return result;
  });
  return (
    cleanReviewCanvasComponent({ ...master, layers, pageFields: [...keys] }) ??
    own
  );
};

export const withLiveMotion = (
  concept: ReviewConcept,
  live: BrandComponent[]
): ReviewConcept => {
  if (live.length === 0) {
    return concept;
  }
  const byId = new Map(live.map((c) => [c.id, c]));
  let changed = false;
  const follow = (element: ReviewConceptElement): ReviewConceptElement => {
    const own = element.canvasComponent;
    const current = own ? byId.get(own.id) : undefined;
    let next = element;
    if (own && current) {
      const updated = refreshCopy(own, current);
      if (JSON.stringify(updated) !== JSON.stringify(own)) {
        changed = true;
        next = { ...element, canvasComponent: updated };
      }
    }
    return mapChildren(next, follow);
  };
  const result = stepsOf(concept).reduce(
    (acc, step, index) =>
      withStep(acc, index, { ...step, elements: step.elements.map(follow) }),
    concept
  );
  return changed ? result : concept;
};
