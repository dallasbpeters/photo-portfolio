import "../../../../../src/index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { CmsContent } from "../../../../../config/cmsBinding.js";
import type { CmsCollection } from "../../../../../config/cmsModel.js";
import { CmsCollectionView } from "../../../../../src/boards/pages/cms/CmsCollectionView";
import type { SiteCmsValue } from "../../../../../src/boards/pages/cms/SiteCms";

const DRAFTS = /Drafts/;
const ATLAS = /Atlas hand/;
const DIGIT = /Digit 5/;

/**
 * The CMS editor: items in a searchable list beside a document editor with
 * a rich text toolbar; the collection's settings on their own tab.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const articles: CmsCollection = {
  fields: [
    { id: "body", name: "Body", type: "richText" },
    { id: "date", name: "Date", type: "date" },
    { id: "accent", name: "Accent", type: "color" },
  ],
  id: "articles",
  name: "Articles",
  slug: "articles",
};

let root: Root | null = null;
let host: HTMLDivElement | null = null;
let content: CmsContent;
const saved: unknown[] = [];

afterEach(async () => {
  await act(() => root?.unmount());
  host?.remove();
  saved.length = 0;
});

const show = async () => {
  content = {
    collections: [articles],
    items: ["Atlas hand", "Digit 5"].map((title, i) => ({
      collectionId: "articles",
      id: `a${i}`,
      slug: title.toLowerCase().replace(" ", "-"),
      sortOrder: i,
      status: i === 0 ? ("published" as const) : ("draft" as const),
      title,
      values: { body: "<p>Old words</p>" },
    })),
  };
  const cms: SiteCmsValue = {
    content,
    deleteCollection: () => Promise.resolve(),
    deleteItem: () => Promise.resolve(),
    error: null,
    saveCollection: (c) => {
      saved.push(c);
      return Promise.resolve(c as CmsCollection);
    },
    saveItem: (item) => {
      saved.push(item);
      return Promise.resolve({ ...item, id: item.id ?? "new-id" });
    },
  };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() =>
    root?.render(
      <CmsCollectionView
        cms={cms}
        collectionId="articles"
        onClose={() => undefined}
      />
    )
  );
};

it("searches and filters the items", async () => {
  await page.viewport(1400, 900);
  await show();
  const items = page.getByRole("region", { name: "Items" });
  await expect.element(items.getByText("Digit 5")).toBeVisible();
  await userEvent.fill(
    page.getByRole("searchbox", { name: "Search items" }),
    "atlas"
  );
  await expect.element(items.getByText("Digit 5")).not.toBeInTheDocument();
  await userEvent.clear(page.getByRole("searchbox", { name: "Search items" }));
  await page.getByRole("radio", { name: DRAFTS }).click();
  await expect.element(items.getByText("Atlas hand")).not.toBeInTheDocument();
  await expect.element(items.getByText("Digit 5")).toBeVisible();
});

it("writes bold words with the toolbar, and saves them by itself", async () => {
  await page.viewport(1400, 900);
  await show();
  await page.getByRole("button", { name: ATLAS }).click();
  const body = page.getByRole("textbox", { name: "Body" });
  await userEvent.click(body);
  await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}");
  await page.getByRole("button", { name: "Bold" }).click();
  // No Save to press: it saves a moment after the change.
  await expect
    .poll(
      () =>
        (saved.at(-1) as { values?: { body?: string } } | undefined)?.values
          ?.body
    )
    .toContain("<strong>Old words</strong>");
});

it("adds a new item once it has a title, then keeps saving that one", async () => {
  await page.viewport(1400, 900);
  await show();
  await page.getByRole("button", { name: "New item" }).click();
  const title = page.getByRole("textbox", { name: "Title" });
  await userEvent.fill(title, "Robot hands, again");
  await expect
    .element(page.getByRole("textbox", { name: "Slug" }))
    .toHaveValue("robot-hands-again");
  await expect
    .poll(() => saved.at(-1))
    .toMatchObject({ slug: "robot-hands-again", title: "Robot hands, again" });
  expect(saved.at(-1)).not.toHaveProperty("id");
  // Typed on: the same item changes, and the title box keeps its words.
  await userEvent.type(title, "!");
  await expect
    .poll(() => saved.at(-1))
    .toMatchObject({ id: "new-id", title: "Robot hands, again!" });
  await expect.element(title).toHaveValue("Robot hands, again!");
  expect(saved.filter((x) => !(x as { id?: string }).id)).toHaveLength(1);
});

it("warns before leaving an item that can't save without a title", async () => {
  await page.viewport(1400, 900);
  await show();
  await page.getByRole("button", { name: "New item" }).click();
  await userEvent.fill(page.getByRole("textbox", { name: "Slug" }), "draft");
  await page.getByRole("button", { name: DIGIT }).click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("can't save until it has a title");
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Slug" }))
    .toHaveValue("draft");
});

it("duplicates an item as a new draft", async () => {
  await page.viewport(1400, 900);
  await show();
  await page.getByRole("button", { name: ATLAS }).click();
  await page.getByRole("button", { name: "Duplicate item" }).click();
  await expect
    .poll(() => saved.at(-1))
    .toMatchObject({
      slug: "atlas-hand-copy",
      status: "draft",
      title: "Atlas hand copy",
    });
  expect(saved.at(-1)).not.toHaveProperty("id");
});

it("keeps the collection's fields in Settings, and reorders them", async () => {
  await page.viewport(1400, 900);
  await show();
  await page.getByRole("tab", { name: "Settings" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Collection name" }))
    .toHaveValue("Articles");
  await page.getByRole("button", { name: "Move Date up" }).click();
  expect((saved.at(-1) as CmsCollection).fields.map((f) => f.id)).toEqual([
    "date",
    "body",
    "accent",
  ]);
});

it("keeps the toolbar above the words, and wraps a long title", async () => {
  await page.viewport(1400, 900);
  await show();
  await page.getByRole("button", { name: ATLAS }).click();
  const bar = host?.querySelector(".cms-rich__toolbar");
  const words = host?.querySelector(".cms-rich__content");
  expect(words?.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    (bar?.getBoundingClientRect().bottom ?? 0) - 1
  );
  const title = page.getByRole("textbox", { name: "Title" });
  await userEvent.fill(
    title,
    "Atlas robot's new hand may outperform humanlike designs, and the factory economics behind it"
  );
  const box = title.element().getBoundingClientRect();
  expect(box.height).toBeGreaterThan(
    Number.parseFloat(getComputedStyle(title.element()).lineHeight) * 1.5
  );
});

it("chooses a color field with the builder's color picker", async () => {
  await page.viewport(1400, 900);
  await show();
  await page.getByRole("button", { name: ATLAS }).click();
  const well = host?.querySelector<HTMLButtonElement>(
    '.cms-item__color .color-well__swatch[aria-label="Accent"]'
  );
  expect(well).not.toBeNull();
  expect(host?.querySelector('.cms-item input[type="color"]')).toBeNull();
  await act(() => well?.click());
  await expect
    .poll(() => document.querySelector(".color-well__picker"))
    .not.toBeNull();
});
