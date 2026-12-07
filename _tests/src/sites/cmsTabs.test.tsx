import "../../../src/index.css";
import { expect, it } from "vitest";
import { bindPage, type CmsContent } from "../../../config/cmsBinding.js";
import {
  createConcept,
  createConceptElement,
} from "../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { renderSitePage } from "../../../src/sites/renderSitePage";

/**
 * Tabs that filter a CMS list: a tab shows the items whose Category reads as
 * its name, "All (n)" shows them all; and a card's button links to its item.
 */

const content: CmsContent = {
  collections: [
    {
      fields: [
        {
          collectionId: "kinds",
          id: "category",
          name: "Category",
          type: "reference",
        },
        { id: "source", name: "Source", type: "link" },
      ],
      id: "articles",
      name: "Articles",
      slug: "articles",
    },
    { fields: [], id: "kinds", name: "Kinds", slug: "kinds" },
  ],
  items: [
    ["a1", "Atlas hand", "k1"],
    ["a2", "Digit 5", "k2"],
    ["a3", "Cube feet", "k1"],
  ]
    .map(([id, title, kind], i) => ({
      collectionId: "articles",
      id: id ?? "",
      slug: id ?? "",
      sortOrder: i,
      status: "published" as const,
      title: title ?? "",
      values: {
        category: kind ?? null,
        source: `https://news.test/${id}`,
      } as Record<string, string | null>,
    }))
    .concat(
      [
        ["k1", "Read deeply"],
        ["k2", "Your buyers saw this"],
      ].map(([id, title], i) => ({
        collectionId: "kinds",
        id: id ?? "",
        slug: id ?? "",
        sortOrder: i,
        status: "published" as const,
        title: title ?? "",
        values: { category: null, source: null },
      }))
    ),
};

const tabs: ReviewConceptElement = {
  ...createConceptElement("tabs"),
  id: "tabs",
  options: ["All (3)", "Read deeply", "Your buyers saw this"],
  text: "All (3)",
};
const more: ReviewConceptElement = {
  ...createConceptElement("button"),
  id: "more",
  text: "Full text",
};
const card: ReviewConceptElement = {
  ...createConceptElement("card"),
  id: "story",
  slots: { footer: { elements: [more] } },
  text: "Designed\nBody",
};
const list: ReviewConceptElement = {
  ...createConceptElement("group"),
  group: { ...createConceptElement("group").group, elements: [card] },
  id: "list",
} as ReviewConceptElement;

const design: PageDesign = {
  boxes: {},
  cms: {
    bindings: {},
    links: { more: "source" },
    lists: {
      list: {
        collectionId: "articles",
        filterField: "category",
        filterTabs: "tabs",
        limit: 10,
      },
    },
    props: { story: { title: "title" } },
  },
  concept: { ...createConcept(), elements: [] },
  height: 600,
  kitId: null,
  sections: [
    {
      anchor: "wire",
      body: "",
      eyebrow: "",
      heading: "The Wire",
      href: "",
      id: "wire",
      linkLabel: "",
      placement: "section",
      slot: { elements: [tabs, list] },
    },
  ],
  version: 1,
  width: 1200,
};

it("marks each copy with its category, the tabs with their list, and links the button", () => {
  const bound = bindPage(design, content, null);
  const [boundTabs, boundList] = bound.sections?.[0]?.slot?.elements ?? [];
  expect(boundTabs?.cmsFilters).toBe("list");
  const copies = boundList?.group?.elements ?? [];
  expect(copies.map((c) => [c.cmsList, c.cmsTag])).toEqual([
    ["list", "Read deeply"],
    ["list", "Your buyers saw this"],
    ["list", "Read deeply"],
  ]);
  expect(copies[1]?.slots?.footer?.elements[0]?.href).toBe(
    "https://news.test/a2"
  );
});

it("filters the list when a tab is clicked on the published page", async () => {
  const html = await renderSitePage(
    {
      ...bindPage(design, content, null),
      route: { description: "", home: true, slug: "x", title: "X" },
    },
    { inlinePreview: true, pageHref: () => "#", siteName: "" }
  );
  const frame = document.createElement("iframe");
  frame.style.cssText = "width:1200px;height:800px";
  frame.srcdoc = html;
  document.body.append(frame);
  await new Promise((done) => frame.addEventListener("load", done));
  await new Promise((done) => setTimeout(done, 200));
  const doc = frame.contentDocument as Document;
  const shown = () =>
    [...doc.querySelectorAll<HTMLElement>('[data-cms-list="list"]')]
      .filter((item) => item.offsetParent !== null)
      .map((item) => item.querySelector("strong")?.textContent);
  expect(shown()).toEqual(["Atlas hand", "Digit 5", "Cube feet"]);
  const tab = (name: string) =>
    doc.querySelector<HTMLElement>(`.concept-tabs__tab[data-option="${name}"]`);
  tab("Read deeply")?.click();
  expect(shown()).toEqual(["Atlas hand", "Cube feet"]);
  expect(tab("Read deeply")?.getAttribute("aria-current")).toBe("page");
  tab("All (3)")?.click();
  expect(shown()).toHaveLength(3);
  // The card's button goes to the item's source.
  const link = doc.querySelector<HTMLAnchorElement>(
    'a[href="https://news.test/a1"]'
  );
  expect(link).not.toBeNull();
  frame.remove();
});
