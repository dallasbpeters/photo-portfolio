import { afterEach, expect, it, vi } from "vitest";
import { OWNER_TOOLS } from "../../../../config/canvasAgent.js";
import type { CmsContent } from "../../../../config/cmsBinding.js";
import { CMS_TOOLS } from "../../../../src/boards/agent/cmsTools";
import { siteCmsApi } from "../../../../src/services/siteCmsService";

/** The canvas agent writes the site's CMS: collections, items, publishing. */

let store: CmsContent;
const ctx = { boardId: "board" };

const fake = () => {
  store = {
    collections: [
      {
        fields: [
          { id: "body", name: "Body", type: "richText" },
          {
            collectionId: "kinds",
            id: "category",
            name: "Category",
            type: "reference",
          },
        ],
        id: "articles",
        name: "Articles",
        slug: "articles",
      },
      { fields: [], id: "kinds", name: "Kinds", slug: "kinds" },
    ],
    items: [
      {
        collectionId: "kinds",
        id: "k1",
        slug: "read-deeply",
        sortOrder: 0,
        status: "published",
        title: "Read deeply",
        values: {},
      },
    ],
  };
  vi.spyOn(siteCmsApi, "load").mockImplementation(() => Promise.resolve(store));
  vi.spyOn(siteCmsApi, "saveItem").mockImplementation((_b, item) => {
    const saved = { ...item, id: item.id ?? "new-item" };
    store = {
      ...store,
      items: [...store.items.filter((i) => i.id !== saved.id), saved],
    };
    return Promise.resolve(saved);
  });
  vi.spyOn(siteCmsApi, "saveCollection").mockImplementation((_b, c) =>
    Promise.resolve({ ...c, id: c.id ?? "new-collection" })
  );
};

afterEach(() => vi.restoreAllMocks());

it("offers the CMS tools to the owner's agent", () => {
  const names = OWNER_TOOLS.map((tool) => tool.name);
  for (const name of Object.keys(CMS_TOOLS)) {
    expect(names).toContain(name);
  }
});

it("writes a published item, its rich text and its category by name", async () => {
  fake();
  const result = await CMS_TOOLS.save_cms_item(ctx, {
    collectionId: "articles",
    published: true,
    title: "Atlas hand, again",
    values: { Body: "First line.\n\nSecond <line>.", category: "Read deeply" },
  });
  expect(result).toEqual({
    item: {
      id: "new-item",
      slug: "atlas-hand-again",
      status: "published",
      title: "Atlas hand, again",
    },
  });
  const saved = store.items.find((i) => i.id === "new-item");
  expect(saved?.values).toEqual({
    body: "<p>First line.</p><p>Second &lt;line&gt;.</p>",
    category: "k1",
  });
  await expect(
    CMS_TOOLS.save_cms_item(ctx, {
      collectionId: "articles",
      title: "X",
      values: { Colour: "red" },
    })
  ).rejects.toThrow("has no field Colour");
});

it("adds fields to a collection without repeating one it has", async () => {
  fake();
  await CMS_TOOLS.save_cms_collection(ctx, {
    collectionId: "articles",
    fields: [
      { name: "body", type: "richText" },
      { name: "Source", type: "link" },
    ],
  });
  const call = vi.mocked(siteCmsApi.saveCollection).mock.calls[0]?.[1];
  expect(call?.fields.map((f) => f.name)).toEqual([
    "Body",
    "Category",
    "Source",
  ]);
  expect(call?.id).toBe("articles");
});
