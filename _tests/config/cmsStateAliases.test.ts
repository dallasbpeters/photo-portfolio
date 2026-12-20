import { expect, it } from "vitest";
import { bindPage } from "../../config/cmsBinding.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import type { PageDesign } from "../../config/pageDesign.js";

/** A card's Hover state shows the item's words, as its Default state does. */

const label = (id: string) => ({
  ...createConceptElement("text"),
  id,
  text: "Designed",
});
const state = (id: string, child: string) => ({
  ...createConceptElement("group"),
  group: { elements: [label(child)] },
  id,
});
const states = {
  ...createConceptElement("group"),
  group: {
    elements: [state("default", "title"), state("hover", "title-hover")],
    stateful: true,
  },
  id: "states",
} as ReturnType<typeof createConceptElement>;

it("fills a later state's layers from what the first state's read", () => {
  const page: PageDesign = {
    boxes: {},
    cms: {
      bindings: {},
      lists: {},
      pageOf: "blog",
      props: { title: { text: "title" } },
    },
    concept: { ...createConcept(), elements: [states] },
    height: 400,
    kitId: null,
    version: 1,
    width: 800,
  };
  const bound = bindPage(
    page,
    {
      collections: [{ fields: [], id: "blog", name: "Blog", slug: "blog" }],
      items: [],
    },
    {
      collectionId: "blog",
      id: "p",
      slug: "p",
      sortOrder: 0,
      status: "published",
      title: "From the item",
      values: {},
    }
  );
  const [root] = bound.concept.elements;
  const words = root?.group?.elements.map((s) => s.group?.elements[0]?.text);
  expect(words).toEqual(["From the item", "From the item"]);
});
