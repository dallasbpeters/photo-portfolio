import { expect, it } from "vitest";
import {
  cleanTriggers,
  withoutVariant,
} from "../../config/componentTriggers.js";
import { cleanSlot } from "../../config/conceptSlots.js";

it("keeps triggers between variants that exist, one per variant and kind", () => {
  expect(
    cleanTriggers(
      [
        { from: 0, on: "hover", to: 1 },
        { from: 0, on: "hover", to: 2 },
        { from: 1, on: "delay", to: 0 },
        { from: 1, on: "click", to: 1 },
        { from: 0, on: "swipe", to: 1 },
        { from: 3, on: "press", to: 0 },
        { duration: 9999, from: 2, on: "press", to: 0 },
        null,
      ],
      3
    )
  ).toEqual(
    [
      { from: 0, on: "hover", to: 1 },
      { from: 0, on: "hover", to: 2 },
      { delay: 1000, from: 1, on: "delay", to: 0 },
      { duration: 2000, from: 2, on: "press", to: 0 },
    ].filter((_, i) => i !== 1)
  );
});

it("drops triggers from plain groups and renumbers after removing a variant", () => {
  const plain = cleanSlot(
    { elements: [], triggers: [{ from: 0, on: "click", to: 1 }] },
    0,
    (value) => value as never
  );
  expect(plain.triggers).toBeUndefined();
  expect(
    withoutVariant(
      [
        { from: 0, on: "hover", to: 1 },
        { from: 2, on: "click", to: 0 },
        { from: 1, on: "delay", to: 2 },
      ],
      1
    )
  ).toEqual([{ from: 1, on: "click", to: 0 }]);
});

it("preserves a variant's layer-specific clicks separately from its background click", () => {
  const root = { from: 0, on: "click", to: 1 };
  const layer = { ...root, source: "label", to: 2 };
  expect(
    cleanTriggers([root, layer, layer, { ...layer, on: "hover" }], 3)
  ).toEqual([root, layer]);
});
