import { expect, it } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import { makeInteractive } from "../../config/interactiveLayer.js";
import { cleanPageDesign, type PageDesign } from "../../config/pageDesign.js";

const page = (layer: ReturnType<typeof createConceptElement>): PageDesign => ({
  boxes: { [layer.id]: { height: 80, width: 200, x: 40, y: 60 } },
  concept: { ...createConcept(), elements: [layer] },
  height: 600,
  kitId: null,
  version: 1,
  width: 1200,
});

it("turns a layer into Default and Hover variants with a hover trigger", () => {
  const button = { ...createConceptElement("button"), id: "cta", text: "Buy" };
  const next = makeInteractive(button, { height: 80, width: 200 });
  expect(next.id).toBe("cta");
  expect(next.text).toBe("Buy");
  expect(next.group?.stateful).toBe(true);
  expect(next.group?.elements.map((el) => el.stateName)).toEqual([
    "Default",
    "Hover",
  ]);
  expect(next.group?.triggers).toEqual([{ from: 0, on: "hover", to: 1 }]);
  const [first, second] = next.group?.elements ?? [];
  expect(first.id).not.toBe(second.id);
  expect(first.layoutItem?.width).toEqual({ mode: "fixed", value: 200 });
});

it("keeps a wrapped layer through cleaning, group layers included", () => {
  const text = createConceptElement("text");
  const base = createConceptElement("group");
  const group = {
    ...base,
    group: { ...base.group, elements: [text] },
    id: "card",
  };
  for (const layer of [
    { ...createConceptElement("button"), id: "cta" },
    group,
  ]) {
    const wrapped = makeInteractive(layer, { height: 80, width: 200 });
    const clean = cleanPageDesign({
      ...page(layer),
      concept: { ...createConcept(), elements: [wrapped] },
    });
    const root = clean?.concept.elements[0];
    expect(root?.group?.stateful).toBe(true);
    expect(root?.group?.elements).toHaveLength(2);
    expect(root?.group?.triggers).toHaveLength(1);
    expect(clean?.boxes[layer.id]).toEqual({
      height: 80,
      width: 200,
      x: 40,
      y: 60,
    });
  }
});

it("keeps a layer's own name when it becomes a component", () => {
  const button = {
    ...createConceptElement("button"),
    id: "cta",
    layerName: "Hero button",
    text: "Buy",
  };
  expect(makeInteractive(button, { height: 80, width: 200 }).layerName).toBe(
    "Hero button"
  );
});
