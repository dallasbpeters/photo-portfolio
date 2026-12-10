import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { componentSource } from "../../../../config/componentSource.js";
import { createStatefulComponent } from "../../../../config/componentStates.js";
import { newComponentStyleLook } from "../../../../config/componentStyleTransfer.js";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import {
  cleanConceptStyles,
  fromStyle,
} from "../../../../config/conceptStyle.js";
import { cleanElement } from "../../../../config/reviewConcept.js";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

const trigger = (scope: Element) => {
  const found = scope.querySelector<HTMLElement>(
    "[data-slot='select-trigger']"
  );
  if (!found) {
    throw new Error("Missing state selector");
  }
  return found;
};

/** Opens the state menu and picks its index-th state; returns its name. */
async function choose(scope: Element, index: number) {
  await userEvent.click(trigger(scope));
  const option = page.getByRole("option").nth(index);
  const name = option.element().textContent ?? "";
  await option.click();
  return name;
}

const shown = (scope: Element) =>
  scope.querySelector("[data-slot='select-value']")?.textContent;

it("saves named states in the kit and switches only the chosen instance", async () => {
  const original = createStatefulComponent();
  original.group = {
    elements: ["Default", "Active"].map((name) => ({
      ...createConceptElement("text"),
      stateName: name,
      text: name,
    })),
    stateful: true,
  };
  const [style] = cleanConceptStyles([
    {
      id: "stateful",
      kind: "group",
      look: newComponentStyleLook(original),
      name: "Workflow",
    },
  ]);
  const insert = () =>
    cleanElement(fromStyle(createConceptElement("group"), style));
  const a = insert(),
    b = insert();
  expect(a.group?.elements[0].id).not.toBe(b.group?.elements[0].id);
  // Exported as React whose variant is state, set from outside or its own.
  expect(componentSource(a, "Workflow").tsx).toContain("onVariantChange");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() =>
      root.render(
        <>
          <ReviewConceptElementView element={a} />
          <ReviewConceptElementView element={b} />
        </>
      )
    );
    const [first, second] = host.querySelectorAll(".concept-states");
    expect(await choose(first, 1)).toBe("Active");
    expect(first.querySelector(".concept-group__items")?.textContent).toBe(
      "Active"
    );
    expect(second.querySelector(".concept-group__items")?.textContent).toBe(
      "Default"
    );
  } finally {
    await act(() => root.unmount());
    host.remove();
  }
});

it("opens every card in an existing unnamed stateful row and collapses them together", async () => {
  const row = createStatefulComponent();
  expect(row.group?.elements).toHaveLength(0);
  row.group = {
    disclosureLabel: "Cards",
    elements: ["Ingestion", "Findings", "Screening"].map((text) => ({
      ...createConceptElement("card"),
      text,
    })),
    layout: "row",
    stateful: true,
  };
  const source = componentSource(row, "Study cards").tsx;
  // An open-and-closed row exports as a button that shows and hides it.
  expect(source).toContain("aria-expanded={open}");
  expect(source).toContain("Screening");
  const rootNode = document.createElement("div");
  document.body.append(rootNode);
  const root = createRoot(rootNode);
  try {
    await act(() => root.render(<ReviewConceptElementView element={row} />));
    expect(rootNode.querySelector("summary")).toBeNull();
    trigger(rootNode);
    const cards = rootNode.querySelectorAll(".concept-group__items > *");
    expect(Array.from(cards, (card) => card.textContent)).toEqual([
      "Ingestion",
      "Findings",
      "Screening",
    ]);
    expect(rootNode.textContent).not.toContain("State 1");
    const second = await choose(rootNode, 1);
    expect(rootNode.querySelector(".concept-group__items")).toBeNull();
    await choose(rootNode, 0);
    expect(rootNode.querySelectorAll(".concept-group__items > *")).toHaveLength(
      3
    );
    const saved = cleanElement({
      ...row,
      group: { ...row.group, initialState: 1 },
    });
    await act(() => root.render(<ReviewConceptElementView element={saved} />));
    expect(shown(rootNode)).toBe(second);
    expect(componentSource(saved, "Study cards").tsx).toContain(
      "defaultOpen = false"
    );
  } finally {
    await act(() => root.unmount());
    rootNode.remove();
  }
});
