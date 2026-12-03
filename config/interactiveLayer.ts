import { createConceptElement } from "./conceptDefaults.js";
import { freshIds } from "./conceptSteps.js";
import type { PageBox } from "./pageDesign.js";
import type { ReviewConceptElement } from "./reviewConcept.js";

/**
 * Any layer on a page (a canvas component, a button, an image) made
 * interactive in one step, as Framer does when you add a variant to a
 * frame: the layer becomes a stateful component with the same id and box,
 * holding the layer as its Default variant and a copy as Hover, with the
 * hover trigger already set. Keeping the id keeps every page interaction
 * that already points at the layer.
 */
export const makeInteractive = (
  layer: ReviewConceptElement,
  box: Pick<PageBox, "height" | "width">,
  preset: "hover" | "custom" = "hover"
): ReviewConceptElement => {
  const fixed = (value: number) => ({ mode: "fixed" as const, value });
  const sized = {
    ...layer.layoutItem,
    height: fixed(box.height),
    width: fixed(box.width),
  };
  const base = { ...freshIds(layer), layoutItem: sized };
  const defaultVariant = { ...base, stateName: "Default" };
  const alternate = {
    ...freshIds(base),
    stateName: preset === "hover" ? "Hover" : "Variant 2",
  };
  const group = createConceptElement("group");
  const name = layer.text.split("\n")[0].trim();
  return {
    ...group,
    group: {
      ...group.group,
      elements: [defaultVariant, alternate],
      stateful: true,
      triggers: preset === "hover" ? [{ from: 0, on: "hover", to: 1 }] : [],
    },
    id: layer.id,
    // A name given in Layers stays the component's name.
    ...(layer.layerName ? { layerName: layer.layerName } : {}),
    text: name || "Component",
  };
};
