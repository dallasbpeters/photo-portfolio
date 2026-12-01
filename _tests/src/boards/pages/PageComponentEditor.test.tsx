import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createStatefulComponent } from "../../../../config/componentStates.js";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import {
  cleanup,
  host,
  kit,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

afterEach(cleanup);

const variant = (name: string) => ({
  ...createConceptElement("text"),
  stateName: name,
  text: `${name} look`,
});
const component = {
  ...createStatefulComponent(),
  text: "Signup button",
};
component.group = {
  ...component.group,
  elements: [variant("Default"), variant("Hover")],
  stateful: true,
};
const design: PageDesign = {
  boxes: { [component.id]: { height: 120, width: 240, x: 40, y: 40 } },
  concept: { ...createConcept(), elements: [component] },
  height: 500,
  kitId: kit.id,
  version: 1,
  width: 800,
};

const button = (name: string) =>
  page.getByRole("button", { exact: true, name });

it("opens a component's variants side by side and wires a hover trigger that Preview plays", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await act(() => button("Move Signup button").click());
  await act(() => button("Edit component").click());
  const artboards = () =>
    [...host.querySelectorAll(".page-builder__artboard-label")].map(
      (label) => label.textContent
    );
  expect(artboards()).toEqual(["DefaultInitial", "Hover"]);
  expect(
    host.querySelectorAll(".page-builder__artboard-frame .page-design__sheet")
  ).toHaveLength(2);

  // Pick the default variant and make hovering show the other one.
  await act(() =>
    host
      .querySelector<HTMLButtonElement>(".page-builder__artboard-label")
      ?.click()
  );
  // The variant sizes its component; the old state fields stay out of the way.
  expect(host.textContent).not.toContain("Position and size");
  expect(host.querySelector('[aria-label="State 1 name"]')).toBeNull();
  await act(() =>
    page.getByRole("spinbutton", { name: "Component width" }).fill("300")
  );
  expect(latest?.boxes[component.id]).toMatchObject({
    height: 120,
    width: 300,
  });
  await act(() => button("Add interaction").click());
  expect(latest?.concept.elements[0]?.group?.triggers).toEqual([
    { from: 0, on: "hover", to: 1 },
  ]);
  expect(
    host.querySelector(".page-builder__artboard-triggers")?.textContent
  ).toBe("While hovering → Hover");

  // A new variant copies the last one and is selected.
  await act(() => button("Add variant").first().click());
  expect(artboards()).toEqual(["DefaultInitial", "Hover", "Variant 3"]);
  expect(
    (host.querySelector('[aria-label="Variant name"]') as HTMLInputElement)
      .value
  ).toBe("Variant 3");
  await act(() => button("Remove variant").click());
  expect(artboards()).toEqual(["DefaultInitial", "Hover"]);

  // Escape leaves the component, not the page builder.
  host
    .querySelector<HTMLButtonElement>(".page-builder__artboard-label")
    ?.focus();
  await userEvent.keyboard("{Escape}");
  expect(host.querySelector(".page-builder__component")).toBeNull();
  expect(host.querySelector(".page-builder")).toBeTruthy();

  await act(() => button("Preview").click());
  const states = host.querySelector(".concept-states");
  expect(states?.textContent).toBe("Default look");
  expect(host.querySelector(".concept-states__selector")).toBeNull();
  await userEvent.hover(states as HTMLElement);
  await vi.waitFor(() => expect(states?.textContent).toBe("Hover look"));
  await userEvent.unhover(states as HTMLElement);
  await vi.waitFor(() => expect(states?.textContent).toBe("Default look"));
});

it("moves on after a delay and on a click", async () => {
  const delayed: PageDesign = {
    ...design,
    concept: {
      ...design.concept,
      elements: [
        {
          ...component,
          group: {
            ...component.group,
            elements: component.group?.elements ?? [],
            triggers: [
              { delay: 50, duration: 0, from: 0, on: "delay", to: 1 },
              { from: 1, on: "click", to: 0 },
            ],
          },
        },
      ],
    },
  };
  await mount(delayed);
  await act(() => button("Preview").click());
  const states = host.querySelector(".concept-states") as HTMLElement;
  await vi.waitFor(() => expect(states.textContent).toBe("Hover look"));
  await act(() => states.click());
  expect(states.textContent).toBe("Default look");
});
