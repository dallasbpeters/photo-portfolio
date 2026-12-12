import { expect, it } from "vitest";
import { bindPage } from "../../config/cmsBinding.js";
import { cmsPropsOf } from "../../config/cmsProps.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import { cleanTooltip } from "../../config/conceptTooltip.js";
import type { PageDesign } from "../../config/pageDesign.js";

const collection = {
  fields: [{ id: "hint", name: "Hint", type: "text" as const }],
  id: "tips",
  name: "Tips",
  slug: "tips",
};
const item = (values: Record<string, string>) => ({
  collectionId: "tips",
  id: "t1",
  slug: "t1",
  sortOrder: 0,
  status: "published" as const,
  title: "One",
  values,
});
const tooltip = cleanTooltip({ text: "Designed hint" });
const button = {
  ...createConceptElement("button"),
  id: "go",
  text: "Go",
  tooltip,
};
const page: PageDesign = {
  boxes: {},
  cms: {
    bindings: {},
    lists: {},
    pageOf: "tips",
    props: { go: { tooltip: "hint" } },
  },
  concept: { ...createConcept(), elements: [button] },
  height: 400,
  kitId: null,
  version: 1,
  width: 800,
};

it("offers a layer's tooltip to the CMS, and fills it from the item", () => {
  expect(tooltip?.text).toBe("Designed hint");
  expect(cmsPropsOf("button")).toContain("tooltip");
  const content = (values: Record<string, string>) => ({
    collections: [collection],
    items: [item(values)],
  });
  const filled = bindPage(
    page,
    content({ hint: "From the item" }),
    item({ hint: "From the item" })
  );
  expect(filled.concept.elements[0]?.tooltip?.text).toBe("From the item");
  // An item with no words for it: no tooltip, not the designed one.
  const none = bindPage(page, content({}), item({}));
  expect(none.concept.elements[0]?.tooltip).toBeUndefined();
});

it("sends a preview's page link to the live site, never to an address the app lacks", () => {
  const link = {
    ...createConceptElement("button"),
    href: "page:pretext",
    id: "b",
  };
  const linked: PageDesign = {
    ...page,
    cms: undefined,
    concept: { ...createConcept(), elements: [link] },
  };
  const bound = bindPage(linked, { collections: [], items: [] }, null, {
    pageHref: (slug) => `/s/site/${slug}/`,
  });
  expect(bound.concept.elements[0]?.href).toBe("/s/site/pretext/");
});
