import "../../../../../src/index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { CmsContent } from "../../../../../config/cmsBinding.js";
import {
  type CmsCollection,
  cleanCollection,
  cleanItem,
} from "../../../../../config/cmsModel.js";
import { CmsCollectionView } from "../../../../../src/boards/pages/cms/CmsCollectionView";
import type { SiteCmsValue } from "../../../../../src/boards/pages/cms/SiteCms";
import type { NewItem } from "../../../../../src/services/siteCmsService";

/** A select field's options, and many items changed at once. */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const articles: CmsCollection = {
  fields: [
    {
      id: "pile",
      name: "Pile",
      options: ["Read deeply", "Know this exists"],
      type: "select",
    },
  ],
  id: "articles",
  name: "Articles",
  slug: "articles",
};

let root: Root | null = null;
let host: HTMLDivElement | null = null;
const savedItems: NewItem[] = [];
const savedCollections: unknown[] = [];
const deleted: string[] = [];

afterEach(async () => {
  await act(() => root?.unmount());
  host?.remove();
  savedItems.length = 0;
  savedCollections.length = 0;
  deleted.length = 0;
});

const show = async () => {
  const content: CmsContent = {
    collections: [articles],
    items: ["Atlas hand", "Digit 5", "Cobots"].map((title, i) => ({
      collectionId: "articles",
      id: `a${i}`,
      slug: `s${i}`,
      sortOrder: i,
      status: "draft" as const,
      title,
      values: (i === 0 ? { pile: "Read deeply" } : {}) as Record<
        string,
        string
      >,
    })),
  };
  const cms: SiteCmsValue = {
    content,
    deleteCollection: () => Promise.resolve(),
    deleteItem: (id) => {
      deleted.push(id);
      return Promise.resolve();
    },
    error: null,
    saveCollection: (c) => {
      savedCollections.push(c);
      return Promise.resolve(c as CmsCollection);
    },
    saveItem: (item) => {
      savedItems.push(item);
      return Promise.resolve({ ...item, id: item.id ?? "new" } as never);
    },
  };
  await page.viewport(1400, 900);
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

it("keeps a select's value only when it is one of its options", () => {
  const collection = cleanCollection({
    ...articles,
    fields: [{ name: "Pile", options: [" A ", "A", "", "B"], type: "select" }],
  });
  expect(collection?.fields[0]?.options).toEqual(["A", "B"]);
  if (!collection) {
    throw new Error("no collection");
  }
  const item = (pile: string) =>
    cleanItem(collection, { id: "i", title: "T", values: { pile } });
  expect(item("B")?.values.pile).toBe("B");
  expect(item("C")?.values.pile).toBeUndefined();
});

it("picks an item's option from a menu", async () => {
  await show();
  await page.getByRole("button", { name: "Digit 5" }).click();
  const select = page.getByRole("combobox", { name: "Pile" });
  await expect.element(select).toBeInTheDocument();
  await userEvent.selectOptions(select, "Know this exists");
  await page.getByRole("button", { name: "Save item" }).click();
  expect(savedItems.at(-1)?.values).toEqual({ pile: "Know this exists" });
});

it("adds a new option from the item itself, to the field and the item", async () => {
  await show();
  await page.getByRole("button", { name: "Digit 5" }).click();
  await userEvent.selectOptions(
    page.getByRole("combobox", { name: "Pile" }),
    "+ New option…"
  );
  const typed = page.getByRole("textbox", { name: "New Pile option" });
  await userEvent.fill(typed, "Use in your content");
  await userEvent.keyboard("{Enter}");
  // The field gains it, for every item.
  expect(savedCollections.at(-1)).toMatchObject({
    fields: [
      { options: ["Read deeply", "Know this exists", "Use in your content"] },
    ],
  });
  // And this item picks it.
  await page.getByRole("button", { name: "Save item" }).click();
  expect(savedItems.at(-1)?.values).toEqual({ pile: "Use in your content" });
});

it("adds and renames a select's options in Settings, renaming it on items", async () => {
  await show();
  await page.getByRole("tab", { name: "Settings" }).click();
  await userEvent.fill(
    page.getByRole("textbox", { name: "New Pile option" }),
    "Use in your content"
  );
  await page.getByRole("button", { name: "Add option" }).click();
  expect(savedCollections.at(-1)).toMatchObject({
    fields: [
      { options: ["Read deeply", "Know this exists", "Use in your content"] },
    ],
  });
  // Several at once, split at their commas (this test's saves don't feed
  // back, so the field still holds its first two).
  await userEvent.fill(
    page.getByRole("textbox", { name: "New Pile option" }),
    "top, background"
  );
  await page.getByRole("button", { name: "Add option" }).click();
  expect(savedCollections.at(-1)).toMatchObject({
    fields: [
      {
        options: ["Read deeply", "Know this exists", "top", "background"],
      },
    ],
  });
  const first = page.getByRole("textbox", { name: "Pile option 1" });
  await userEvent.fill(first, "Read Deeply");
  await userEvent.keyboard("{Enter}");
  await expect
    .poll(() => savedItems.at(-1))
    .toMatchObject({ id: "a0", values: { pile: "Read Deeply" } });
});

it("publishes, sets a field on, and deletes checked items", async () => {
  await show();
  await page.getByRole("checkbox", { name: "Check Atlas hand" }).click();
  await page.getByRole("checkbox", { name: "Check Cobots" }).click();
  const batch = page.getByRole("region", { name: "Edit checked items" });
  await expect.element(batch.getByText("2 items checked")).toBeInTheDocument();
  await batch.getByRole("button", { name: "Publish 2" }).click();
  await expect
    .element(batch.getByText("Published 2 items."))
    .toBeInTheDocument();
  expect(savedItems.map((i) => [i.id, i.status])).toEqual([
    ["a0", "published"],
    ["a2", "published"],
  ]);
  savedItems.length = 0;
  await userEvent.selectOptions(
    batch.getByRole("combobox", { name: "Pile" }),
    "Know this exists"
  );
  await batch.getByRole("button", { name: "Set Pile on 2 items" }).click();
  await expect.poll(() => savedItems.length).toBe(2);
  expect(savedItems.every((i) => i.values.pile === "Know this exists")).toBe(
    true
  );
  await batch.getByRole("button", { name: "Delete 2 items…" }).click();
  await batch
    .getByRole("button", { exact: true, name: "Delete 2 items" })
    .click();
  await expect.poll(() => deleted).toEqual(["a0", "a2"]);
  await expect
    .element(page.getByRole("region", { name: "Edit checked items" }))
    .not.toBeInTheDocument();
});

it("checks every shown item at once", async () => {
  await show();
  await page.getByRole("checkbox", { name: "Check all 3 shown" }).click();
  await expect.element(page.getByText("3 items checked")).toBeInTheDocument();
});
