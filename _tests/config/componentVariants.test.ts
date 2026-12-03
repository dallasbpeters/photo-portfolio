import { expect, it } from "vitest";
import { cleanInstance } from "../../config/componentInstance.js";
import { addComponentVariant } from "../../config/componentVariants.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import { everyElement } from "../../config/conceptSlots.js";
import {
  createInstance,
  type SiteComponent,
  syncInstances,
  variantRoot,
} from "../../config/pageComponents.js";
import type { PageDesign } from "../../config/pageDesign.js";

const title = { ...createConceptElement("text"), id: "title", text: "Title" };
const note = { ...createConceptElement("text"), id: "note", text: "Note" };
const card: PageDesign = {
  boxes: {
    note: { height: 20, width: 100, x: 0, y: 60 },
    title: { height: 40, width: 200, x: 10, y: 10 },
  },
  component: { name: "Card" },
  concept: { ...createConcept(), elements: [title, note] },
  height: 200,
  kitId: null,
  version: 1,
  width: 320,
};

const withStates = () => {
  const hover = addComponentVariant(card, "hover");
  const press = hover && addComponentVariant(hover.page, "press");
  if (!press) {
    throw new Error("no variants");
  }
  return press.page;
};

it("turns a component's layers into Default, then adds Hover and Pressed with their triggers", () => {
  const page = withStates();
  const root = variantRoot(page);
  expect(root?.group.elements.map((v) => v.stateName)).toEqual([
    "Default",
    "Hover",
    "Pressed",
  ]);
  // Default holds the frame's layers where they sat.
  const [first, second] = root?.group.elements ?? [];
  expect(first.group?.elements.map((el) => el.id)).toEqual(["title", "note"]);
  expect(first.group?.elements[0].layoutItem).toMatchObject({
    left: 10,
    position: "absolute",
    top: 10,
  });
  // Hover is a copy with its own ids.
  expect(second.group?.elements.map((el) => el.text)).toEqual([
    "Title",
    "Note",
  ]);
  expect(second.group?.elements[0].id).not.toBe("title");
  // Hover from Default; Pressed from Hover, so pressing while hovering works.
  expect(root?.group.triggers).toEqual([
    { from: 0, on: "hover", to: 1 },
    { from: 1, on: "press", to: 2 },
  ]);
  expect(page.boxes).toEqual({
    [root?.id ?? ""]: { height: 80, width: 210, x: 0, y: 0 },
  });
});

it("starts each instance in its chosen variant and carries overrides to every variant", () => {
  const page = withStates();
  const component: SiteComponent = { id: "card", info: { name: "Card" }, page };
  const plain = createInstance(component, "one");
  const chosen = {
    ...createInstance(component, "two"),
    instance: {
      of: "card",
      overrides: { note: { hidden: true }, title: { text: "Hello" } },
      variant: 2,
    },
  };
  const synced = syncInstances(
    {
      ...card,
      component: undefined,
      concept: { ...card.concept, elements: [plain, chosen] },
    },
    [component]
  );
  const [first, second] = synced.concept.elements.map(
    (el) => el.group?.elements[0]
  );
  expect(first?.group?.stateful).toBe(true);
  expect(first?.group?.initialState).toBeUndefined();
  expect(second?.group?.initialState).toBe(2);
  // The override set on Default's layers reaches Hover's and Pressed's too.
  for (const variant of second?.group?.elements ?? []) {
    const texts = everyElement([variant])
      .filter((el) => el.kind === "text")
      .map((el) => el.text);
    expect(texts).toEqual(["Hello"]);
  }
  expect(cleanInstance(chosen.instance).instance?.variant).toBe(2);
  expect(cleanInstance({ of: "card", variant: -1 }).instance).toEqual({
    of: "card",
  });
});

it("refuses variants for layers nested too deep to fit an instance", () => {
  let deep = { ...createConceptElement("text"), id: "leaf" };
  for (let i = 0; i < 2; i += 1) {
    const group = createConceptElement("group");
    deep = { ...group, group: { ...group.group, elements: [deep] } };
  }
  const page: PageDesign = {
    ...card,
    boxes: { [deep.id]: { height: 20, width: 20, x: 5, y: 5 } },
    concept: { ...card.concept, elements: [deep] },
  };
  expect(addComponentVariant(page, "variant")).toBeNull();
});

it("inherits a non-first initial variant and persists an explicit first variant", () => {
  const page = withStates();
  const root = variantRoot(page);
  if (!root) {
    throw new Error("Expected component variants");
  }
  root.group.initialState = 2;
  const component = { id: "menu", info: { name: "Menu" }, page };
  const inherit = createInstance(component, "inherit");
  const override = createInstance(component, "override");
  override.instance = cleanInstance({ of: "menu", variant: 0 }).instance;
  const synced = syncInstances(
    { ...page, concept: { ...page.concept, elements: [inherit, override] } },
    [component]
  );
  expect(
    synced.concept.elements.map(
      (el) => el.group?.elements[0].group?.initialState
    )
  ).toEqual([2, 0]);
});
