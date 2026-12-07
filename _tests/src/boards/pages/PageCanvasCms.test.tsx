import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { CmsContent } from "../../../../config/cmsBinding.js";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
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
afterEach(cleanup);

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
const choose = async (select: string, option: string) => {
  await page.getByRole("combobox", { name: select }).click();
  await page.getByRole("option", { exact: true, name: option }).click();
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
  await expect
    .element(page.getByText("Summary", { exact: true }))
    .toBeVisible();
  expect(store.collections[0]?.fields).toEqual([
    { id: "summary", name: "Summary", type: "text" },
  ]);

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
  await click("button", "Add item");
  expect(store.items).toMatchObject([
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
