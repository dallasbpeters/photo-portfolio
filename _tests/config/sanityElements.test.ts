import { expect, it } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import type { PageDesign } from "../../config/pageDesign.js";
import { sitePageDoc } from "../../config/sanityPage.js";
import { applySitePage } from "../../config/sanityPageApply.js";
import type { TextStyle } from "../../config/textStyle.js";

const source = { dataset: "production", projectId: "6bd3kvum" };

/** A canvas component with a Label property. */
const button = (id: string) => ({
  ...createConceptElement("canvas"),
  canvasComponent: {
    height: 40,
    id: "cta",
    kitId: "kit",
    layers: [
      {
        body: "Buy now",
        config: null,
        fontSize: 16,
        height: 40,
        imageUrl: null,
        kind: "text" as const,
        lid: "label",
        textStyle: { color: "#111111" } as TextStyle,
        thumbUrl: null,
        width: 160,
        x: 0,
        y: 0,
      },
    ],
    name: "Cta",
    placement: {},
    props: [
      {
        field: "body" as const,
        id: "p-label",
        lid: "label",
        name: "Label",
        overridable: true,
        type: "text" as const,
      },
    ],
    updatedAt: "",
    width: 160,
  },
  id,
  text: "Cta",
});

/** A panel holding a card, whose body slot holds a canvas button. */
const card = {
  ...createConceptElement("card"),
  id: "card-1",
  slots: { body: { elements: [button("btn-in-card")] } },
  text: "Pricing\nPlans for every team.",
};
const panel = {
  ...createConceptElement("panel"),
  id: "panel-1",
  slots: { body: { elements: [card] } },
};

const page: PageDesign = {
  boxes: {},
  concept: { ...createConcept(), elements: [panel] } as PageDesign["concept"],
  height: 800,
  kitId: null,
  route: { description: "", home: false, slug: "about", title: "About" },
  sections: [
    {
      anchor: "menu",
      body: "",
      eyebrow: "",
      heading: "",
      href: "",
      id: "stage-1",
      linkLabel: "",
      placement: "stage",
      stage: {
        frontCard: {
          sectionSlot: { elements: [button("btn-in-stage")] },
          sectionText: "Hello there",
          sectionTitle: "Welcome",
        },
        links: [{ label: "Work", link: "#work", sectionTitle: "Our work" }],
      },
    },
  ] as PageDesign["sections"],
  version: 1,
  width: 1200,
};

const doc = sitePageDoc("board", "frame", page, () => undefined);
const named = (key: string) => doc.components?.find((c) => c._key === key);
const value = (key: string, prop: string) =>
  named(key)?.props?.find((p) => p.key === prop);

it("sends cards, canvas components and Stage cards, however deep they sit", () => {
  expect(named("card-1")?.name).toBe("Card · Pricing");
  expect(value("card-1", "title")?.text).toBe("Pricing");
  expect(value("card-1", "body")?.longText).toBe("Plans for every team.");
  // A canvas component in a card's slot, and one in a Stage card's slot.
  expect(value("btn-in-card", "p-label")?.text).toBe("Buy now");
  expect(value("btn-in-stage", "p-label")?.text).toBe("Buy now");
  expect(value("stage-1-front", "sectionTitle")?.text).toBe("Welcome");
  expect(value("stage-1-front", "sectionText")?.longText).toBe("Hello there");
  expect(value("stage-1-link-0", "label")?.text).toBe("Work");
  expect(value("stage-1-link-0", "sectionTitle")?.text).toBe("Our work");
  // A panel has no words of its own to send.
  expect(named("panel-1")).toBeUndefined();
});

it("writes Sanity's words back into each of them", () => {
  const edited = {
    ...doc,
    components: doc.components?.map((c) => ({
      ...c,
      props: c.props?.map((p) => {
        if (p.kind === "text") {
          return { ...p, text: `${p.text ?? ""}!` };
        }
        return p.kind === "longText" ? { ...p, longText: "New body" } : p;
      }),
    })),
  };
  const next = applySitePage(page, edited, source);
  const [nextPanel] = next.concept.elements;
  const nextCard = nextPanel?.slots?.body?.elements[0];
  expect(nextCard?.text).toBe("Pricing!\nNew body");
  expect(
    nextCard?.slots?.body?.elements[0]?.canvasComponent?.layers[0]?.body
  ).toBe("Buy now!");
  const stage = next.sections?.[0]?.stage as Record<string, never>;
  const front = stage.frontCard as Record<string, unknown>;
  expect(front.sectionTitle).toBe("Welcome!");
  expect(front.sectionText).toBe("New body");
  const slot = front.sectionSlot as { elements: typeof page.concept.elements };
  expect(slot.elements[0]?.canvasComponent?.layers[0]?.body).toBe("Buy now!");
  const [link] = stage.links as Record<string, unknown>[];
  expect(link?.label).toBe("Work!");
  expect(link?.link).toBe("#work");
});

it("leaves the page alone when Sanity holds what it holds", () => {
  const out = applySitePage(page, doc, source);
  expect(out.concept.elements).toEqual(page.concept.elements);
  expect(out.sections).toEqual(page.sections);
});
