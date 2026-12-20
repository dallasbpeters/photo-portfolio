import { expect, it } from "vitest";
import { cleanInstance } from "../../config/componentInstance.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import {
  createInstance,
  fitsInInstance,
  instanceChildId,
  type SiteComponent,
  siteComponentsOf,
  syncInstances,
} from "../../config/pageComponents.js";
import { cleanPageDesign, type PageDesign } from "../../config/pageDesign.js";
import { syncBoardComponents } from "../../src/boards/pages/siteComponentBoard";
import type { BoardItem } from "../../src/types";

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
const component: SiteComponent = {
  id: "card",
  info: { name: "Card" },
  page: card,
};

it("keeps an instance's component and overrides, and a component's name", () => {
  expect(
    cleanInstance({
      of: "card",
      overrides: {
        note: { hidden: true, junk: 1 },
        title: { text: "Hi" },
        x: {},
      },
    })
  ).toEqual({
    instance: {
      of: "card",
      overrides: { note: { hidden: true }, title: { text: "Hi" } },
    },
  });
  expect(cleanInstance({ overrides: {} })).toEqual({});
  const instance = createInstance(component, "one");
  const page = cleanPageDesign({
    ...card,
    component: { name: "Card" },
    concept: { ...card.concept, elements: [instance] },
  });
  expect(page?.component).toEqual({ name: "Card" });
  expect(page?.concept.elements[0]?.instance).toEqual({ of: "card" });
});

it("copies the component's layers where they sit, with this instance's text", () => {
  const instance = createInstance(component, "one");
  const layers = instance.group?.elements ?? [];
  expect(layers.map((layer) => layer.text)).toEqual(["Title", "Note"]);
  expect(layers[0]?.id).toBe(instanceChildId("one", "title"));
  expect(layers[0]?.layoutItem).toEqual({
    height: { mode: "fixed", value: 40 },
    left: 10,
    position: "absolute",
    top: 10,
    width: { mode: "fixed", value: 200 },
  });

  const page: PageDesign = {
    ...card,
    component: undefined,
    concept: {
      ...card.concept,
      elements: [
        {
          ...instance,
          instance: {
            of: "card",
            overrides: { note: { hidden: true }, title: { text: "Hello" } },
          },
        },
      ],
    },
  };
  // The component changes; the instance follows and keeps its overrides.
  const edited = {
    ...component,
    page: {
      ...card,
      concept: {
        ...card.concept,
        elements: [{ ...title, color: "#ff0000" }, note],
      },
    },
  };
  const [synced] = syncInstances(page, [edited]).concept.elements;
  expect(synced?.group?.elements).toHaveLength(1);
  expect(synced?.group?.elements[0]).toMatchObject({
    color: "#ff0000",
    text: "Hello",
  });
  // A page with no instances is returned as it is.
  expect(syncInstances(card, [edited])).toBe(card);
});

it("refills pages and the components that hold a changed component", () => {
  const frame = (id: string, pageDesign: PageDesign): BoardItem =>
    ({
      config: { pageDesign },
      height: 100,
      id,
      kind: "frame",
      width: 100,
      x: 0,
      y: 0,
      z: 0,
    }) as BoardItem;
  const hero: PageDesign = {
    ...card,
    boxes: { inner: { height: 100, width: 200, x: 0, y: 0 } },
    component: { name: "Hero" },
    concept: {
      ...card.concept,
      elements: [createInstance(component, "inner")],
    },
  };
  const home: PageDesign = {
    ...card,
    boxes: { outer: { height: 100, width: 200, x: 0, y: 0 } },
    component: undefined,
    concept: {
      ...card.concept,
      elements: [
        createInstance(
          { id: "hero", info: { name: "Hero" }, page: hero },
          "outer"
        ),
      ],
    },
  };
  const renamed: PageDesign = {
    ...card,
    concept: { ...card.concept, elements: [{ ...title, text: "New" }, note] },
  };
  const board = syncBoardComponents(
    [frame("card", renamed), frame("hero", hero), frame("home", home)],
    "card"
  );
  expect(siteComponentsOf(board).map((c) => c.id)).toEqual(["card", "hero"]);
  const text = JSON.stringify(board.find((item) => item.id === "home")?.config);
  expect(text).toContain('"text":"New"');
});

it("hides a layer in a card's slot, and refuses a selection too big for one instance", () => {
  const body = { ...createConceptElement("text"), id: "body", text: "Body" };
  const holder = {
    ...createConceptElement("card"),
    id: "holder",
    slots: { body: { elements: [body] } },
  };
  const page: PageDesign = {
    ...card,
    concept: { ...card.concept, elements: [holder] },
  };
  const instance = createInstance({ ...component, page }, "slotted");
  const hidden = createInstance({ ...component, page }, "slotted");
  hidden.instance = { of: "card", overrides: { body: { hidden: true } } };
  const shownSlot = syncInstances(
    { ...card, concept: { ...card.concept, elements: [instance] } },
    [{ ...component, page }]
  ).concept.elements[0].group?.elements[0].slots?.body?.elements;
  const hiddenSlot = syncInstances(
    { ...card, concept: { ...card.concept, elements: [hidden] } },
    [{ ...component, page }]
  ).concept.elements[0].group?.elements[0].slots?.body?.elements;
  expect(shownSlot).toHaveLength(1);
  expect(hiddenSlot).toHaveLength(0);

  expect(fitsInInstance([title, note])).toBe(true);
  expect(fitsInInstance([])).toBe(false);
  const many = Array.from({ length: 25 }, (_, i) => ({
    ...title,
    id: `t${i}`,
  }));
  expect(fitsInInstance(many)).toBe(false);
  let deep = title;
  for (let level = 0; level < 4; level += 1) {
    deep = {
      ...createConceptElement("group"),
      group: { elements: [deep] },
      id: `g${level}`,
    };
  }
  expect(fitsInInstance([deep])).toBe(false);
});

it("refills an instance in a section's slot, the CMS's lists too, with its overrides", () => {
  const instance = {
    ...createInstance(component, "slotted"),
    instance: { of: "card", overrides: { title: { text: "From the slot" } } },
  };
  const page: PageDesign = {
    ...card,
    component: undefined,
    concept: { ...card.concept, elements: [] },
    sections: [
      {
        anchor: "list",
        body: "",
        eyebrow: "",
        heading: "",
        href: "",
        id: "s",
        linkLabel: "",
        placement: "section",
        slot: { elements: [instance] },
      },
    ],
  };
  const [slotted] =
    syncInstances(page, [component]).sections?.[0]?.slot?.elements ?? [];
  expect(slotted?.group?.elements[0]?.text).toBe("From the slot");
});
