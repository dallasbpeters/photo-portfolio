import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { CmsContent } from "../../../../../config/cmsBinding.js";
import {
  createConcept,
  createConceptElement,
} from "../../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../../config/pageDesign.js";
import { cleanPageSections } from "../../../../../config/pageSections.js";
import { setBuilderMode } from "../../../../../src/boards/pages/builderMode";
import {
  cleanup,
  host,
  kit,
  latest,
  mount,
} from "../../../../../src/boards/pages/pageCanvasTestHarness";
import { siteCmsApi } from "../../../../../src/services/siteCmsService";

vi.mock("../../../../../src/boards/brand/ActiveBrand", async (o) => ({
  ...(await o<typeof import("../../../../../src/boards/brand/ActiveBrand")>()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

const ARTICLES_ROW = /Articles/;
const WHY_ROW = /Why evidence wins/;
const LAUNCH_ROW = /Launch notes/;
const ARTICLES = "00000000-0000-4000-8000-000000000001";
const FIRST = "00000000-0000-4000-8000-000000000101";
const LAUNCH = "00000000-0000-4000-8000-000000000102";
let store: CmsContent;
beforeEach(() => {
  store = {
    collections: [
      {
        fields: [{ id: "more", name: "Read next", type: "link" }],
        id: ARTICLES,
        name: "Articles",
        slug: "articles",
      },
    ],
    items: [
      { id: FIRST, slug: "why", sortOrder: 1, title: "Why evidence wins" },
      { id: LAUNCH, slug: "launch", sortOrder: 2, title: "Launch notes" },
    ].map((i) => ({
      ...i,
      collectionId: ARTICLES,
      status: "published" as const,
      values: {},
    })),
  };
  vi.spyOn(siteCmsApi, "load").mockImplementation(() => Promise.resolve(store));
});
// What reads the CMS is Content mode's: these tests work there.
beforeEach(() => setBuilderMode("content"));
afterEach(async () => {
  setBuilderMode("design");
  await cleanup();
});

it("links a CMS item to another, found by searching the link field, as Framer's does", async () => {
  const save = vi
    .spyOn(siteCmsApi, "saveItem")
    .mockImplementation((_b, item) =>
      Promise.resolve({ ...item, id: item.id ?? FIRST, slug: item.slug })
    );
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  await page.getByRole("tab", { name: "CMS" }).click();
  await page.getByRole("button", { name: ARTICLES_ROW }).click();
  await page.getByRole("button", { name: WHY_ROW }).click();
  const field = page.getByRole("combobox", { name: "Read next" });
  await field.click();
  await userEvent.type(field, "launch");
  // The item, under its collection, with its address beside it.
  const option = page.getByRole("option", { name: LAUNCH_ROW });
  await expect.element(option).toBeVisible();
  expect(host.textContent).toContain("/articles/launch");
  // On the window, over the form: nothing around the field clips it.
  const list = host.querySelector<HTMLElement>(".link-picker__list");
  expect(list && getComputedStyle(list).position).toBe("fixed");
  expect(list?.closest(".cms-item")).toBeNull();
  await option.click();
  await expect.element(field).toHaveValue("Articles · Launch notes");
  // The link's own words and title, under its address.
  await userEvent.fill(
    page.getByRole("textbox", { name: "Read next · text" }),
    "Sign up"
  );
  await userEvent.fill(
    page.getByRole("textbox", { name: "Read next · title" }),
    "Start free"
  );
  // It saves by itself.
  await expect.poll(() => save.mock.calls.length).toBeGreaterThan(0);
  const saved = save.mock.calls.at(-1)?.[1].values;
  expect(saved?.more).toBe(`cms:${LAUNCH}`);
  expect(saved?.["more.text"]).toBe("Sign up");
  expect(saved?.["more.title"]).toBe("Start free");
});

it("makes a Text field Rich text from the item itself, and the editor opens in place", async () => {
  store = {
    ...store,
    collections: [
      {
        ...store.collections[0],
        fields: [{ id: "summary", name: "Summary", type: "text" }],
      },
    ],
  };
  const saveCollection = vi
    .spyOn(siteCmsApi, "saveCollection")
    .mockImplementation((_b, collection) => {
      const saved = { ...collection, id: collection.id ?? ARTICLES };
      store = { ...store, collections: [saved] };
      return Promise.resolve(saved);
    });
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  await page.getByRole("tab", { name: "CMS" }).click();
  await page.getByRole("button", { name: ARTICLES_ROW }).click();
  await page.getByRole("button", { name: WHY_ROW }).click();
  await page.getByRole("button", { name: "Make rich text" }).click();
  await expect.poll(() => saveCollection.mock.calls.length).toBe(1);
  expect(saveCollection.mock.calls[0]?.[1].fields[0]?.type).toBe("richText");
  // The Tiptap editor, with its toolbar, where the plain box was.
  await expect
    .element(page.getByRole("textbox", { name: "Summary" }))
    .toHaveAttribute("contenteditable", "true");
});

it("connects each of a Stage header's opening card fields to the CMS under the field", async () => {
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      cms: {
        bindings: {},
        lists: {},
        sections: { menu: { collectionId: ARTICLES, fields: {}, pick: FIRST } },
      },
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: cleanPageSections([
        { anchor: "menu", id: "menu", placement: "stage", stage: {} },
      ]),
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  await expect
    .element(page.getByRole("combobox", { name: "Title from the CMS" }))
    .toBeInTheDocument();
  // The card's picture settings are folded under its words: open them.
  await page
    .getByText("Picture and background", { exact: true })
    .first()
    .click();
  for (const name of [
    "Body from the CMS",
    "Card image from the CMS",
    "Button text from the CMS",
    "Button link from the CMS",
  ]) {
    expect(page.getByRole("combobox", { name }).query()).not.toBeNull();
  }
  // Connected, the field shows the item's title, not typed words.
  await page.getByRole("combobox", { name: "Title from the CMS" }).click();
  await page.getByRole("option", { exact: true, name: "Title" }).click();
  await expect
    .element(page.getByText("Why evidence wins").first())
    .toBeInTheDocument();
  expect(host.querySelector(".stage-cms__value")?.textContent).toBe(
    "Why evidence wins"
  );
});

it("connects a Story chapter to a CMS item, its heading shown from the item", async () => {
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      cms: {
        bindings: {},
        lists: {},
        sections: {
          "story/chapter-1": {
            collectionId: ARTICLES,
            fields: {},
            pick: LAUNCH,
          },
        },
      },
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: cleanPageSections([
        { anchor: "story", id: "story", placement: "story" },
      ]),
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  await page
    .getByRole("combobox", { name: "Chapter heading from the CMS" })
    .click();
  await page.getByRole("option", { exact: true, name: "Title" }).click();
  await expect
    .poll(() =>
      [...host.querySelectorAll(".stage-cms__value")].map((e) => e.textContent)
    )
    .toContain("Launch notes");
});

it("picks an icon for an item's Icon field from the page's icon set", async () => {
  store = {
    ...store,
    collections: [
      {
        ...store.collections[0],
        fields: [{ id: "glyph", name: "Icon", type: "icon" }],
      },
    ],
  };
  const save = vi
    .spyOn(siteCmsApi, "saveItem")
    .mockImplementation((_b, item) =>
      Promise.resolve({ ...item, id: item.id ?? FIRST, slug: item.slug })
    );
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  await page.getByRole("tab", { name: "CMS" }).click();
  await page.getByRole("button", { name: ARTICLES_ROW }).click();
  await page.getByRole("button", { name: WHY_ROW }).click();
  const picker = host.querySelector<HTMLButtonElement>(
    '.cms-item__field button[aria-haspopup="listbox"]'
  );
  expect(picker).not.toBeNull();
  await act(() => picker?.click());
  const first = host.querySelector<HTMLElement>(
    '[role="option"]:not([aria-selected="true"])'
  );
  const name =
    first?.getAttribute("title") ?? first?.getAttribute("aria-label");
  await act(() => first?.click());
  await expect.poll(() => save.mock.calls.length).toBeGreaterThan(0);
  expect(typeof save.mock.calls.at(-1)?.[1].values.glyph).toBe("string");
  expect(name).toBeTruthy();
});

it("repeats a card in a chapter's slot for each CMS item, set from the slot's own list", async () => {
  const card = {
    ...createConceptElement("card"),
    id: "promo",
    text: "Title\nBody",
  };
  const [story] = cleanPageSections([
    { anchor: "story", id: "story", placement: "story" },
  ]);
  const chapters = story?.story?.chapters ?? [];
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: story
        ? [
            {
              ...story,
              story: {
                ...(story.story as NonNullable<typeof story.story>),
                chapters: chapters.map((c, i) =>
                  i === 0 ? { ...c, slot: { elements: [card] } } : c
                ),
              },
            },
          ]
        : [],
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  // Open the card in the chapter's slot list.
  const toggle = [
    ...host.querySelectorAll<HTMLButtonElement>(
      ".review-concepts__element-toggle"
    ),
  ].find((b) => b.textContent?.toLowerCase().includes("card"));
  await act(() => toggle?.click());
  await page
    .getByRole("combobox", { name: "Repeat for each item in" })
    .first()
    .click();
  await page.getByRole("option", { exact: true, name: "Articles" }).click();
  await expect
    .poll(() => Object.values(latest?.cms?.lists ?? {})[0]?.collectionId)
    .toBe(ARTICLES);
  const slot = latest?.sections?.[0]?.story?.chapters[0]?.slot?.elements[0];
  expect(slot?.kind).toBe("group");
  expect(slot?.group?.elements[0]?.id).toBe("promo");
});

it("fills a chapter's slot from the CMS: the first card the template, one per item", async () => {
  const cards = ["a", "b", "c"].map((id) => ({
    ...createConceptElement("card"),
    id: `card-${id}`,
    text: `Card ${id}\nBody`,
  }));
  const [story] = cleanPageSections([
    { anchor: "story", id: "story", placement: "story" },
  ]);
  const chapters = story?.story?.chapters ?? [];
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: story
        ? [
            {
              ...story,
              story: {
                ...(story.story as NonNullable<typeof story.story>),
                chapters: chapters.map((c, i) =>
                  i === 0
                    ? {
                        ...c,
                        slot: {
                          columnMin: 400,
                          elements: cards,
                          layout: "grid" as const,
                        },
                      }
                    : c
                ),
              },
            },
          ]
        : [],
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  await expect
    .element(page.getByText("the other 2 become items", { exact: false }))
    .toBeInTheDocument();
  // Connect to CMS: an existing collection, its parts read by field.
  await page.getByRole("button", { name: "Connect to CMS" }).click();
  await userEvent.selectOptions(
    page.getByRole("combobox", { name: "Collection" }),
    ARTICLES
  );
  const connect = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === "Connect"
  );
  await act(() => connect?.click());
  await expect
    .poll(() => Object.values(latest?.cms?.lists ?? {})[0]?.collectionId)
    .toBe(ARTICLES);
  const slot = latest?.sections?.[0]?.story?.chapters[0]?.slot;
  expect(slot?.elements).toHaveLength(1);
  expect(slot?.layout).toBe("column");
  // The list keeps the grid, holding the first card as its template.
  expect(slot?.elements[0]?.group?.layout).toBe("grid");
  expect(slot?.elements[0]?.group?.elements.map((e) => e.id)).toEqual([
    "card-a",
  ]);
});

it("shows a slot button's CMS words where they come from, not a box to type in", async () => {
  const go = { ...createConceptElement("button"), id: "go", text: "Start now" };
  const [story] = cleanPageSections([
    { anchor: "story", id: "story", placement: "story" },
  ]);
  const chapters = story?.story?.chapters ?? [];
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      cms: {
        bindings: {},
        lists: {},
        props: { go: { text: "more.text" } },
      },
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: story
        ? [
            {
              ...story,
              story: {
                ...(story.story as NonNullable<typeof story.story>),
                chapters: chapters.map((c, i) =>
                  i === 0 ? { ...c, slot: { elements: [go] } } : c
                ),
              },
            },
          ]
        : [],
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  const toggle = [
    ...host.querySelectorAll<HTMLButtonElement>(
      ".review-concepts__element-toggle"
    ),
  ].find((b) => b.textContent?.toLowerCase().includes("button"));
  await act(() => toggle?.click());
  await expect
    .element(page.getByText("From the CMS · Read next · text"))
    .toBeInTheDocument();
  expect(
    [
      ...host.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        "input, textarea"
      ),
    ].some((field) => field.value === "Start now")
  ).toBe(false);
});

it("turns a card's corner circle on with a switch, or leaves it to a CMS toggle", async () => {
  const promo = {
    ...createConceptElement("card"),
    id: "circled",
    text: "A\nB",
  };
  const [story] = cleanPageSections([
    { anchor: "story", id: "story", placement: "story" },
  ]);
  const chapters = story?.story?.chapters ?? [];
  const design = (cms?: PageDesign["cms"]): PageDesign => ({
    boxes: {},
    ...(cms ? { cms } : {}),
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: kit.id,
    sections: story
      ? [
          {
            ...story,
            story: {
              ...(story.story as NonNullable<typeof story.story>),
              chapters: chapters.map((c, i) =>
                i === 0 ? { ...c, slot: { elements: [promo] } } : c
              ),
            },
          },
        ]
      : [],
    version: 1,
    width: 1000,
  });
  const openCard = async () => {
    const toggle = [
      ...host.querySelectorAll<HTMLButtonElement>(
        ".review-concepts__element-toggle"
      ),
    ].find((b) => b.textContent?.toLowerCase().includes("card"));
    await act(() => toggle?.click());
  };
  await page.viewport(1440, 900);
  await mount(design(), { boardId: "b" });
  await openCard();
  // A direct click: a locator's click on a nested group times out here.
  const circle = [...host.querySelectorAll<HTMLLabelElement>("label")].find(
    (l) => l.textContent?.trim() === "Corner circle"
  );
  expect(circle).toBeTruthy();
  await act(() => circle?.querySelector("input")?.click());
  await expect
    .poll(
      () =>
        latest?.sections?.[0]?.story?.chapters[0]?.slot?.elements[0]?.cardLook
          ?.expand?.corner
    )
    .toBe("top-right");
});

it("offers a list's own Toggle fields for the corner circle of the card inside it", async () => {
  store = {
    ...store,
    collections: [
      {
        ...(store.collections[0] as CmsContent["collections"][number]),
        fields: [{ id: "circle", name: "Has circle", type: "toggle" }],
      },
    ],
  };
  const card = {
    ...createConceptElement("card"),
    id: "inside-card",
    text: "A\nB",
  };
  const list = {
    ...createConceptElement("group"),
    group: { ...createConceptElement("group").group, elements: [card] },
    id: "inside-list",
  } as ReturnType<typeof createConceptElement>;
  const [story] = cleanPageSections([
    { anchor: "story", id: "story", placement: "story" },
  ]);
  const chapters = story?.story?.chapters ?? [];
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      cms: {
        bindings: {},
        lists: { "inside-list": { collectionId: ARTICLES, limit: 10 } },
      },
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: story
        ? [
            {
              ...story,
              story: {
                ...(story.story as NonNullable<typeof story.story>),
                chapters: chapters.map((c, i) =>
                  i === 0 ? { ...c, slot: { elements: [list] } } : c
                ),
              },
            },
          ]
        : [],
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  // Open the list, then the card in it: its own CMS group lists the
  // list's collection's fields.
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
  await open("group");
  await open("card");
  const circle = page
    .getByRole("combobox", { name: "Corner circle from" })
    .first();
  await circle.click();
  await expect
    .element(page.getByRole("option", { exact: true, name: "Has circle" }))
    .toBeInTheDocument();
});

it("offers a card's settings only the fields that can fill them", async () => {
  store = {
    ...store,
    collections: [
      {
        ...(store.collections[0] as CmsContent["collections"][number]),
        fields: [
          { id: "headline", name: "Title", type: "text" },
          {
            id: "where",
            name: "Placement",
            options: ["top", "background"],
            type: "select",
          },
        ],
      },
    ],
  };
  const card = {
    ...createConceptElement("card"),
    id: "fit-card",
    text: "A\nB",
  };
  const list = {
    ...createConceptElement("group"),
    group: { ...createConceptElement("group").group, elements: [card] },
    id: "fit-list",
  } as ReturnType<typeof createConceptElement>;
  const [section] = cleanPageSections([
    { anchor: "s", id: "s", placement: "section", slot: { elements: [list] } },
  ]);
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      cms: {
        bindings: {},
        lists: { "fit-list": { collectionId: ARTICLES, limit: 10 } },
      },
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: section ? [section] : [],
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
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
  await open("group");
  await open("card");
  // A place is read from a Select, never from a Text field such as Title.
  await page.getByText("Media from the CMS", { exact: true }).first().click();
  await page
    .getByRole("combobox", { name: "Media place from" })
    .first()
    .click();
  await expect
    .element(page.getByRole("option", { exact: true, name: "Placement" }))
    .toBeInTheDocument();
  expect(
    page.getByRole("option", { exact: true, name: "Title" }).query()
  ).toBeNull();
  await userEvent.keyboard("{Escape}");
  // No Color field: no color settings, and a line says what would add them.
  expect(
    page.getByRole("combobox", { name: "Edge color from" }).query()
  ).toBeNull();
  await expect
    .element(page.getByText("once Articles has", { exact: false }).first())
    .toBeInTheDocument();
});

it("makes a new collection from a slot's cards: each card an item, each part a field", async () => {
  const cards = ["Design", "Build", "Host"].map((title, i) => ({
    ...createConceptElement("card"),
    id: `card-${i}`,
    text: `${title}\nWhat ${title.toLowerCase()} gives you.`,
  }));
  const made = vi
    .spyOn(siteCmsApi, "saveCollection")
    .mockImplementation((_b, c) => Promise.resolve({ ...c, id: "services" }));
  const items = vi
    .spyOn(siteCmsApi, "saveItem")
    .mockImplementation((_b, item) =>
      Promise.resolve({ ...item, id: item.id ?? item.slug })
    );
  const [story] = cleanPageSections([
    { anchor: "story", id: "story", placement: "story" },
  ]);
  const chapters = story?.story?.chapters ?? [];
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: story
        ? [
            {
              ...story,
              story: {
                ...(story.story as NonNullable<typeof story.story>),
                chapters: chapters.map((c, i) =>
                  i === 0 ? { ...c, slot: { elements: cards } } : c
                ),
              },
            },
          ]
        : [],
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  await page.getByRole("button", { name: "Connect to CMS" }).click();
  await userEvent.fill(page.getByPlaceholder("Services").first(), "Services");
  const connect = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === "Connect"
  );
  await act(() => connect?.click());
  await expect.poll(() => items.mock.calls.length).toBe(3);
  // The title is the item's own; the words below it a field.
  expect(made.mock.calls[0]?.[1]).toMatchObject({
    fields: [{ name: "Details", type: "text" }],
    name: "Services",
  });
  expect(items.mock.calls.map((c) => c[1].title)).toEqual([
    "Design",
    "Build",
    "Host",
  ]);
  expect(items.mock.calls[1]?.[1].values).toEqual({
    details: "What build gives you.",
  });
  // The first card repeats for each item, its parts reading the fields.
  await expect
    .poll(() => Object.values(latest?.cms?.lists ?? {})[0]?.collectionId)
    .toBe("services");
  expect(latest?.cms?.props?.["card-0"]).toEqual({
    body: "details",
    title: "title",
  });
});
