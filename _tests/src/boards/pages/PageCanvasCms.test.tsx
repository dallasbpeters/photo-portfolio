import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { CmsContent } from "../../../../config/cmsBinding.js";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import { setBuilderMode } from "../../../../src/boards/pages/builderMode";
import {
  cleanup,
  host,
  kit,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";
import { siteCmsApi } from "../../../../src/services/siteCmsService";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

const PRICING = /Pricing \(plans\)/;
const STORY = /Story \(particles on scroll\)/;

// The CMS API, kept in memory: ids are handed out as the server would.
let store: CmsContent;
let next = 0;
const uuid = () => {
  next += 1;
  return `00000000-0000-4000-8000-${String(next).padStart(12, "0")}`;
};
beforeEach(() => {
  store = { collections: [], items: [] };
  vi.spyOn(siteCmsApi, "load").mockImplementation(() => Promise.resolve(store));
  vi.spyOn(siteCmsApi, "saveCollection").mockImplementation(
    (_board, collection) => {
      const saved = { ...collection, id: collection.id ?? uuid() };
      store = {
        ...store,
        collections: [
          ...store.collections.filter((c) => c.id !== saved.id),
          saved,
        ],
      };
      return Promise.resolve(saved);
    }
  );
  vi.spyOn(siteCmsApi, "saveItem").mockImplementation((_board, item) => {
    const saved = {
      ...item,
      id: item.id ?? uuid(),
      slug: item.slug || item.title.toLowerCase().replaceAll(" ", "-"),
    };
    store = {
      ...store,
      items: [...store.items.filter((i) => i.id !== saved.id), saved],
    };
    return Promise.resolve(saved);
  });
});
// What reads the CMS is Content mode's: these tests work there.
beforeEach(() => setBuilderMode("content"));
afterEach(async () => {
  setBuilderMode("design");
  await cleanup();
});

const headline = { ...createConceptElement("text"), text: "Designed words" };
const design: PageDesign = {
  boxes: { [headline.id]: { height: 100, width: 300, x: 40, y: 40 } },
  concept: { ...createConcept(), elements: [headline] },
  height: 600,
  kitId: kit.id,
  route: { description: "", home: false, slug: "blog", title: "Blog" },
  version: 1,
  width: 1000,
};

const click = (role: "button" | "tab" | "option", name: string) =>
  act(() => page.getByRole(role, { exact: true, name }).click());
/** Opens the section's content dialog from its fields. */
const sectionContent = () =>
  act(() =>
    page
      .getByRole("complementary", { name: "Properties" })
      .getByRole("button", { name: "Connect to CMS" })
      .click()
  );
const choose = async (
  select: string,
  option: string,
  within: ReturnType<typeof page.getByRole> | typeof page = page
) => {
  await act(async () => {
    await within
      .getByRole("combobox", { exact: true, name: select })
      .click({ timeout: 5000 });
  });
  await act(async () => {
    await page
      .getByRole("option", { exact: true, name: option })
      .click({ timeout: 5000 });
  });
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
};

it("builds a collection, adds an item, and shows it on a collection page", async () => {
  await page.viewport(1440, 900);
  await mount(design, { boardId: "board" });
  await click("tab", "CMS");
  await click("button", "New collection");
  // The collection opens over the canvas to give it fields.
  await expect
    .element(page.getByRole("region", { name: "Collection 1 collection" }))
    .toBeVisible();
  await userEvent.fill(page.getByLabelText("New field name"), "Summary");
  await click("button", "Add field");
  // A new collection opens on its Settings; the field is listed there.
  await expect
    .element(page.getByRole("textbox", { name: "Field name: Summary" }))
    .toBeVisible();
  expect(store.collections[0]?.fields).toEqual([
    { id: "summary", name: "Summary", type: "text" },
  ]);

  await click("tab", "Items (0)");
  await click("button", "New item");
  await userEvent.fill(
    page.getByLabelText("Title", { exact: true }),
    "First post"
  );
  await userEvent.fill(
    page.getByLabelText("Summary", { exact: true }),
    "Words from the CMS"
  );
  await act(() => page.getByRole("checkbox", { name: "Published" }).click());
  // It adds itself once it has a title, and saves each change after.
  await expect
    .poll(() => store.items)
    .toMatchObject([
      {
        slug: "first-post",
        status: "published",
        title: "First post",
        values: { summary: "Words from the CMS" },
      },
    ]);

  // Back on the page: make it the collection's page and bind the headline.
  await click("button", "Back to page");
  const collectionId = store.collections[0]?.id ?? "";
  await choose("Collection page for", "Collection 1");
  expect(latest?.cms?.pageOf).toBe(collectionId);
  await click("button", "Move Designed words");
  await choose("Words from", "Summary");
  // Saved as the layer's Words prop (config/cmsProps.ts).
  expect(latest?.cms?.props?.[headline.id]).toEqual({ text: "summary" });

  // Preview draws the page with its first published item.
  await click("button", "Preview");
  await expect.element(page.getByText("Words from the CMS")).toBeVisible();
  expect(host.querySelector("main")?.textContent).not.toContain(
    "Designed words"
  );
});

it("shows the CMS group on a layer before the site has a collection", async () => {
  await page.viewport(1440, 900);
  await mount(design, { boardId: "board" });
  await click("button", "Move Designed words");
  await expect
    .element(
      page.getByText("This site has no collections yet", { exact: false })
    )
    .toBeVisible();
});

it("repeats a card in a section for each item, its title from the CMS", async () => {
  await page.viewport(1440, 1000);
  store = {
    collections: [{ fields: [], id: "wire", name: "The Wire", slug: "wire" }],
    items: [1, 2].map((n) => ({
      collectionId: "wire",
      id: `item-${n}`,
      slug: `story-${n}`,
      sortOrder: n,
      status: "published" as const,
      title: `Story ${n}`,
      values: {},
    })),
  };
  const card = {
    ...createConceptElement("card"),
    id: "wire-card",
    text: "Designed title\nDesigned body",
  };
  await mount(
    {
      ...design,
      concept: { ...createConcept(), elements: [] },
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
          slot: { elements: [card] },
        },
      ],
    },
    { boardId: "board" }
  );
  const drawn = host.querySelector<HTMLElement>(
    '.site-section#wire [data-element-id="wire-card"]'
  );
  if (!drawn) {
    throw new Error("The card is not on the canvas");
  }
  drawn.scrollIntoView();
  const box = drawn.getBoundingClientRect();
  await act(() => {
    (drawn.querySelector("strong") ?? drawn).dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        button: 0,
        clientX: box.left + 20,
        clientY: box.top + 20,
      })
    );
  });
  const popover = page.getByRole("region", {
    name: "Designed title properties",
  });
  await choose("Repeat for each item in", "The Wire", popover);
  const group = latest?.sections?.[0]?.slot?.elements[0];
  expect(group?.kind).toBe("group");
  expect(group?.group?.elements[0]?.id).toBe("wire-card");
  expect(latest?.cms?.lists[group?.id ?? ""]).toEqual({
    collectionId: "wire",
    limit: 10,
  });
  await choose("Title from", "Title", popover);
  expect(latest?.cms?.props?.["wire-card"]).toEqual({ title: "title" });
  // The canvas itself shows a card per item, as Framer's does.
  await expect
    .poll(() => host.querySelector(".site-section#wire")?.textContent ?? "")
    .toContain("Story 2");
  expect(host.querySelector(".site-section#wire")?.textContent).toContain(
    "Story 1"
  );
  // A click on a copy edits the card it was copied from.
  const copy = host.querySelector<HTMLElement>(
    '.site-section#wire [data-element-id^="wire-card~"]'
  );
  expect(copy).not.toBeNull();
  // Preview draws one card per published item, each with its own title.
  await click("button", "Preview");
  await expect.element(page.getByText("Story 1")).toBeVisible();
  await expect.element(page.getByText("Story 2")).toBeVisible();
  await click("button", "Edit page");
  // The card names its list; the list's settings are the list's alone,
  // not shown again on the card (they showed twice).
  await expect
    .element(
      popover.getByText("Repeats once per item of The Wire", { exact: false })
    )
    .toBeInTheDocument();
  await expect
    .element(popover.getByRole("spinbutton", { name: "Skip first" }))
    .not.toBeInTheDocument();
});

it("repeats a section's cards for a collection, from its Section content", async () => {
  await page.viewport(1440, 1000);
  store = {
    collections: [{ fields: [], id: "wire", name: "The Wire", slug: "wire" }],
    items: [],
  };
  const card = {
    ...createConceptElement("card"),
    id: "desk-card",
    text: "Designed\nBody",
  };
  await mount(
    {
      ...design,
      concept: { ...createConcept(), elements: [] },
      sections: [
        {
          anchor: "desk",
          body: "",
          eyebrow: "",
          heading: "The Desk",
          href: "",
          id: "desk",
          linkLabel: "",
          placement: "section",
          slot: { elements: [card] },
        },
      ],
    },
    { boardId: "board" }
  );
  // One place: the section's content, opened from its fields (or Layers).
  await sectionContent();
  await userEvent.selectOptions(
    page.getByRole("combobox", { name: "Its cards" }),
    "One for each item of The Wire"
  );
  const group = latest?.sections?.[0]?.slot?.elements[0];
  expect(group?.kind).toBe("group");
  expect(latest?.cms?.lists[group?.id ?? ""]?.collectionId).toBe("wire");
});

it("repeats one group inside a section, keeping the section's own heading row", async () => {
  await page.viewport(1440, 1000);
  store = {
    collections: [{ fields: [], id: "wire", name: "The Wire", slug: "wire" }],
    items: [],
  };
  const cards = ["one", "two", "three"].map((id) => ({
    ...createConceptElement("card"),
    id: `card-${id}`,
    text: `Card ${id}\nWords`,
  }));
  const grid = {
    ...createConceptElement("group"),
    group: { columns: 2, elements: cards, gap: 25, layout: "grid" as const },
    id: "card-grid",
  };
  const lead = { ...createConceptElement("text"), id: "lead", text: "Lead" };
  await mount(
    {
      ...design,
      concept: { ...createConcept(), elements: [] },
      sections: [
        {
          anchor: "desk",
          body: "",
          eyebrow: "",
          heading: "The Desk",
          href: "",
          id: "desk",
          linkLabel: "",
          placement: "section",
          slot: { elements: [lead, grid] },
        },
      ],
    },
    { boardId: "board" }
  );
  await sectionContent();
  await userEvent.selectOptions(
    page.getByRole("combobox", { name: "What repeats" }),
    "card-grid"
  );
  await userEvent.selectOptions(
    page.getByRole("combobox", { name: "Its cards" }),
    "One for each item of The Wire"
  );
  // The grid itself is the list: its first card the template, its layout
  // kept, and the text beside it left alone.
  const slot = latest?.sections?.[0]?.slot;
  expect(slot?.elements.map((e) => e.id)).toEqual(["lead", "card-grid"]);
  expect(latest?.cms?.lists["card-grid"]?.collectionId).toBe("wire");
  const kept = slot?.elements[1]?.group;
  expect(kept?.elements.map((e) => e.id)).toEqual(["card-one"]);
  expect(kept?.layout).toBe("grid");
  expect(kept?.columns).toBe(2);
});

it("adds a section of any design from the Insert tab", async () => {
  await page.viewport(1440, 900);
  await mount(design, { boardId: "board" });
  await click("tab", "Insert");
  await act(() => page.getByRole("button", { name: PRICING }).first().click());
  expect(latest?.sections?.length).toBe(1);
  expect(latest?.sections?.[0]?.slot?.elements.length).toBeGreaterThan(0);
});

it("still repeats a section's card on a collection page", async () => {
  await page.viewport(1440, 1000);
  store = {
    collections: [{ fields: [], id: "wire", name: "The Wire", slug: "wire" }],
    items: [],
  };
  const card = {
    ...createConceptElement("card"),
    id: "page-card",
    text: "Designed\nBody",
  };
  await mount(
    {
      ...design,
      cms: { bindings: {}, lists: {}, pageOf: "wire" },
      concept: { ...createConcept(), elements: [] },
      sections: [
        {
          anchor: "desk",
          body: "",
          eyebrow: "",
          heading: "The Desk",
          href: "",
          id: "desk",
          linkLabel: "",
          placement: "section",
          slot: { elements: [card] },
        },
      ],
    },
    { boardId: "board" }
  );
  await sectionContent();
  await userEvent.selectOptions(
    page.getByRole("combobox", { name: "Its cards" }),
    "One for each item of The Wire"
  );
  expect(latest?.sections?.[0]?.slot?.elements[0]?.kind).toBe("group");
});

it("reads the CMS again on return, so a field added elsewhere shows", async () => {
  await page.viewport(1440, 900);
  store = {
    collections: [{ fields: [], id: "wire", name: "The Wire", slug: "wire" }],
    items: [],
  };
  await mount(
    { ...design, cms: { bindings: {}, lists: {}, pageOf: "wire" } },
    { boardId: "board" }
  );
  await click("button", "Move Designed words");
  await expect
    .element(page.getByRole("combobox", { name: "Words from" }))
    .toBeVisible();
  // Added in Sanity or another tab, not here.
  store = {
    ...store,
    collections: [
      {
        fields: [{ id: "summary", name: "Summary", type: "text" }],
        id: "wire",
        name: "The Wire",
        slug: "wire",
      },
    ],
  };
  await act(() => {
    window.dispatchEvent(new Event("focus"));
  });
  await page.getByRole("combobox", { name: "Words from" }).click();
  await expect
    .element(page.getByRole("option", { exact: true, name: "Summary" }))
    .toBeVisible();
});

it("puts a card's Category into the badge inside it", async () => {
  await page.viewport(1440, 1000);
  store = {
    collections: [
      {
        fields: [{ id: "category", name: "Category", type: "reference" }],
        id: "articles",
        name: "Articles",
        slug: "articles",
      },
      { fields: [], id: "kinds", name: "Kinds", slug: "kinds" },
    ],
    items: [
      {
        collectionId: "articles",
        id: "a1",
        slug: "atlas",
        sortOrder: 0,
        status: "published",
        title: "Atlas hand",
        values: { category: "k1" },
      },
      {
        collectionId: "kinds",
        id: "k1",
        slug: "vendor",
        sortOrder: 0,
        status: "published",
        title: "Vendor claim",
        values: {},
      },
    ],
  };
  const badge = {
    ...createConceptElement("badge"),
    id: "kind-badge",
    text: "Designed badge",
  };
  const card = {
    ...createConceptElement("card"),
    id: "story-card",
    slots: { header: { elements: [badge] } },
    text: "Designed\nBody",
  };
  await mount(
    {
      ...design,
      cms: { bindings: {}, lists: {}, pageOf: "articles" },
      concept: { ...createConcept(), elements: [] },
      sections: [
        {
          anchor: "desk",
          body: "",
          eyebrow: "",
          heading: "The Desk",
          href: "",
          id: "desk",
          linkLabel: "",
          placement: "section",
          slot: { elements: [card] },
        },
      ],
    },
    { boardId: "board" }
  );
  const inspector = page.getByRole("complementary", { name: "Properties" });
  // The badge is set from its own CMS group, in the card's slot list.
  const open = (kind: string) =>
    act(() =>
      [
        ...host.querySelectorAll<HTMLButtonElement>(
          ".review-concepts__element-toggle"
        ),
      ]
        .find((b) => b.textContent?.toLowerCase().includes(kind))
        ?.click()
    );
  await open("card");
  await open("badge");
  await choose("Words from", "Category", inspector);
  expect(latest?.cms?.props?.["kind-badge"]).toEqual({ text: "category" });
  // The canvas shows the referenced item's title, not its id.
  await expect
    .poll(() => host.querySelector(".site-section#desk")?.textContent ?? "")
    .toContain("Vendor claim");
});

it("lists every section type first in Insert, Story included", async () => {
  await page.viewport(1440, 900);
  await mount(design, { boardId: "board" });
  await click("tab", "Insert");
  const groups = [
    ...host.querySelectorAll(".page-builder__insert-panel summary"),
  ].map((summary) => summary.textContent?.trim());
  expect(groups[0]).toBe("Sections");
  await act(() => page.getByRole("button", { name: STORY }).first().click());
  expect(latest?.sections?.at(-1)?.placement).toBe("story");
  expect(latest?.sections?.at(-1)?.story).toBeDefined();
});

it("sets a hero to show the first item of a collection", async () => {
  await page.viewport(1440, 1000);
  store = {
    collections: [
      {
        fields: [{ id: "summary", name: "Summary", type: "text" }],
        id: "wire",
        name: "The Wire",
        slug: "wire",
      },
    ],
    items: [
      {
        collectionId: "wire",
        id: "w1",
        slug: "story-1",
        sortOrder: 0,
        status: "published",
        title: "Story 1",
        values: { summary: "First summary" },
      },
    ],
  };
  await mount(
    {
      ...design,
      concept: { ...createConcept(), elements: [] },
      sections: [
        {
          anchor: "top",
          body: "Designed words",
          eyebrow: "",
          heading: "Designed heading",
          href: "",
          id: "hero",
          linkLabel: "",
          placement: "section",
        },
      ],
    },
    { boardId: "board" }
  );
  const inspector = page.getByRole("complementary", { name: "Properties" });
  await sectionContent();
  await userEvent.selectOptions(
    page.getByRole("combobox", { name: "The section shows" }),
    "An item of The Wire"
  );
  // Clicked in the page: mounted alone here, the builder covers dialogs
  // (on a board, its container keeps them above it).
  await act(() =>
    document
      .querySelector<HTMLButtonElement>('button[aria-label="Close content"]')
      ?.click()
  );
  // The right panel's field then picks what it reads.
  await choose("Heading from CMS", "Title", inspector);
  expect(latest?.cms?.sections?.hero).toEqual({
    collectionId: "wire",
    fields: { heading: "title" },
    pick: "first",
  });
  // The canvas shows the item's title as the section's heading.
  await expect
    .poll(() => host.querySelector(".site-section#top h2")?.textContent)
    .toBe("Story 1");
});

it("connects a section's heading to the CMS from under the field, in one choice", async () => {
  await page.viewport(1440, 1000);
  store = {
    collections: [{ fields: [], id: "wire", name: "The Wire", slug: "wire" }],
    items: [
      {
        collectionId: "wire",
        id: "w1",
        slug: "story-1",
        sortOrder: 0,
        status: "published",
        title: "Story 1",
        values: {},
      },
    ],
  };
  await mount(
    {
      ...design,
      concept: { ...createConcept(), elements: [] },
      sections: [
        {
          anchor: "top",
          body: "",
          eyebrow: "",
          heading: "Designed heading",
          href: "",
          id: "hero",
          linkLabel: "Read it",
          placement: "section",
        },
      ],
    },
    { boardId: "board" }
  );
  const inspector = page.getByRole("complementary", { name: "Properties" });
  await choose("Heading from CMS", "The Wire (first item): Title", inspector);
  expect(latest?.cms?.sections?.hero).toEqual({
    collectionId: "wire",
    fields: { heading: "title" },
    pick: "first",
  });
  await choose("Link text from CMS", "Title", inspector);
  expect(latest?.cms?.sections?.hero?.fields).toEqual({
    heading: "title",
    linkLabel: "title",
  });
  await expect
    .poll(() => host.querySelector(".site-section#top h2")?.textContent)
    .toBe("Story 1");
});

it("links a section to one CMS item's page", async () => {
  await page.viewport(1440, 1000);
  store = {
    collections: [{ fields: [], id: "wire", name: "The Wire", slug: "wire" }],
    items: [
      {
        collectionId: "wire",
        id: "w1",
        slug: "story-1",
        sortOrder: 0,
        status: "published",
        title: "Story 1",
        values: {},
      },
    ],
  };
  await mount(
    {
      ...design,
      concept: { ...createConcept(), elements: [] },
      sections: [
        {
          anchor: "top",
          body: "",
          eyebrow: "",
          heading: "Read this",
          href: "",
          id: "hero",
          linkLabel: "Read it",
          placement: "section",
        },
      ],
    },
    { boardId: "board" }
  );
  const inspector = page.getByRole("complementary", { name: "Properties" });
  await choose("Or link to a page or CMS item", "The Wire: Story 1", inspector);
  expect(latest?.sections?.[0]?.href).toBe("cms:w1");
});

it("shows a section's item, and repeats its cards for the items that item names", async () => {
  await page.viewport(1440, 1000);
  const feature = (id: string, title: string) => ({
    collectionId: "features",
    id,
    slug: id,
    sortOrder: 0,
    status: "published" as const,
    title,
    values: {},
  });
  store = {
    collections: [
      {
        fields: [
          {
            collectionId: "features",
            id: "features",
            name: "Features",
            type: "references",
          },
        ],
        id: "sections",
        name: "Pretext Sections",
        slug: "sections",
      },
      { fields: [], id: "features", name: "Features", slug: "features" },
    ],
    items: [
      feature("f1", "Drafts in your voice"),
      feature("f2", "Results, organized"),
      feature("f3", "Not for this section"),
      {
        collectionId: "sections",
        id: "s1",
        slug: "s1",
        sortOrder: 0,
        status: "published",
        title: "Built for the way you work",
        values: { features: "f2,f1" },
      },
    ],
  };
  const card = {
    ...createConceptElement("card"),
    id: "feature-card",
    text: "Designed\nBody",
  };
  await mount(
    {
      ...design,
      concept: { ...createConcept(), elements: [] },
      sections: [
        {
          anchor: "work",
          body: "",
          eyebrow: "",
          heading: "Designed heading",
          href: "",
          id: "work",
          linkLabel: "",
          placement: "section",
          slot: { elements: [card] },
        },
      ],
    },
    { boardId: "board" }
  );
  // From the section's row in Layers.
  await act(() =>
    page
      .getByRole("button", { name: "Connect Designed heading to CMS" })
      .click()
  );
  await userEvent.selectOptions(
    page.getByRole("combobox", { name: "The section shows" }),
    "An item of Pretext Sections"
  );
  // Its item's own Features are offered first, by name.
  await userEvent.selectOptions(
    page.getByRole("combobox", { name: "Its cards" }),
    "One for each of this item's Features"
  );
  const [list] = Object.values(latest?.cms?.lists ?? {});
  expect(list).toMatchObject({ collectionId: "features", from: "features" });
  await userEvent.selectOptions(
    page.getByRole("combobox", { name: "Heading from" }),
    "Title"
  );
  // The canvas: the section's item's heading, and only its two features.
  await expect
    .poll(() => host.querySelector(".site-section#work h2")?.textContent)
    .toBe("Built for the way you work");
  await expect
    .poll(
      () =>
        host.querySelectorAll(
          ".site-section#work .review-concepts__card-preview"
        ).length
    )
    .toBe(2);
  // Layers says what it shows.
  expect(
    host.querySelector(".page-builder__layer-cms")?.getAttribute("aria-label")
  ).toBe("Designed heading: from Pretext Sections · Features");
});
