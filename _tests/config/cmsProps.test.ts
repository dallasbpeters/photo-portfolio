import { expect, it } from "vitest";
import { bindPage, cleanPageCms } from "../../config/cmsBinding.js";
import type { CmsCollection, CmsItem } from "../../config/cmsModel.js";
import { cmsPropsOf } from "../../config/cmsProps.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import type { PageDesign } from "../../config/pageDesign.js";
import { splitCardText } from "../../config/reviewConcept.js";
import { propField, withProp } from "../../src/boards/pages/cms/cmsEdit";

/**
 * A component's properties each read a CMS field, and a component in a
 * collection list repeats once per item, each copy reading its own.
 */

const stories: CmsCollection = {
  fields: [
    { id: "summary", name: "Summary", type: "richText" },
    { id: "photo", name: "Photo", type: "image" },
  ],
  id: "wire",
  name: "The Wire",
  slug: "wire",
};
const story = (n: number): CmsItem => ({
  collectionId: "wire",
  id: `s${n}`,
  slug: `story-${n}`,
  sortOrder: n,
  status: "published",
  title: `Story ${n}`,
  values: { photo: `https://x.test/${n}.jpg`, summary: `Summary ${n}` },
});
const content = { collections: [stories], items: [story(2), story(1)] };

const card = {
  ...createConceptElement("card"),
  text: "Designed\nDesigned body",
};
const list = {
  ...createConceptElement("group"),
  group: { ...createConceptElement("group").group, elements: [card] },
} as ReturnType<typeof createConceptElement>;

const page = (cms: PageDesign["cms"]): PageDesign => ({
  boxes: {},
  cms,
  concept: { ...createConcept(), elements: [list] },
  height: 600,
  kitId: null,
  version: 1,
  width: 1200,
});

it("offers each kind its own props", () => {
  expect(cmsPropsOf("card")).toEqual([
    "title",
    "body",
    "media",
    "background",
    "icon",
    "expand",
  ]);
  expect(cmsPropsOf("image")).toEqual(["image"]);
  // A button's words and its icon; an icon layer its icon alone.
  expect(cmsPropsOf("button")).toEqual(["text", "icon"]);
  expect(cmsPropsOf("icon")).toEqual(["icon"]);
  expect(cmsPropsOf("group")).toEqual([]);
});

it("repeats a card per item, each prop from its own field", () => {
  let cms = withProp(undefined, card.id, "title", "title");
  cms = withProp(cms, card.id, "body", "summary");
  cms = withProp(cms, card.id, "media", "photo");
  cms = {
    ...(cms as NonNullable<typeof cms>),
    lists: { [list.id]: { collectionId: "wire", limit: 10 } },
  };
  const ids = new Set([list.id, card.id]);
  const kept = cleanPageCms(cms, ids);
  expect(kept?.props?.[card.id]).toEqual({
    body: "summary",
    media: "photo",
    title: "title",
  });
  const bound = bindPage(page(kept ?? undefined), content, null);
  const copies = bound.concept.elements[0]?.group?.elements ?? [];
  expect(copies).toHaveLength(2);
  expect(copies.map((c) => splitCardText(c.text))).toEqual([
    { body: "Summary 1", title: "Story 1" },
    { body: "Summary 2", title: "Story 2" },
  ]);
  expect(copies.map((c) => c.cardLook?.media?.url)).toEqual([
    "https://x.test/1.jpg",
    "https://x.test/2.jpg",
  ]);
});

it("reads an older single binding as the matching prop, and replaces it", () => {
  const legacy = {
    bindings: { [card.id]: { field: "title", to: "text" as const } },
    lists: {},
  };
  expect(propField(legacy, card.id, "text")).toBe("title");
  const next = withProp(legacy, card.id, "text", "summary");
  expect(next?.bindings).toEqual({});
  expect(propField(next, card.id, "text")).toBe("summary");
  expect(withProp(next, card.id, "text", null)).toBeUndefined();
});

it("starts a list at its second item with an offset of 1", () => {
  const cms = cleanPageCms(
    {
      bindings: {},
      lists: { [list.id]: { collectionId: "wire", limit: 10, offset: 1 } },
      props: { [card.id]: { title: "title" } },
    },
    new Set([list.id, card.id])
  );
  expect(cms?.lists[list.id]?.offset).toBe(1);
  const copies =
    bindPage(page(cms ?? undefined), content, null).concept.elements[0]?.group
      ?.elements ?? [];
  expect(copies.map((c) => splitCardText(c.text).title)).toEqual(["Story 2"]);
  // No offset is kept as none.
  expect(
    cleanPageCms(
      {
        bindings: {},
        lists: { [list.id]: { collectionId: "wire", limit: 10, offset: 0 } },
      },
      new Set([list.id])
    )?.lists[list.id]
  ).toEqual({ collectionId: "wire", limit: 10 });
});

it("fills a card's background picture, its icon and its corner circle per item", () => {
  const promos: CmsCollection = {
    fields: [
      { id: "photo", name: "Photo", type: "image" },
      { id: "mark", name: "Mark", type: "icon" },
      { id: "circle", name: "Has circle", type: "toggle" },
    ],
    id: "promos",
    name: "Promos",
    slug: "promos",
  };
  const item = (n: number, circle: boolean): CmsItem => ({
    collectionId: "promos",
    id: `p${n}`,
    slug: `p-${n}`,
    sortOrder: n,
    status: "published",
    title: `Promo ${n}`,
    values: { circle, mark: "Rocket01", photo: `https://x.test/${n}.jpg` },
  });
  let cms = withProp(undefined, card.id, "background", "photo");
  cms = withProp(cms, card.id, "icon", "mark");
  cms = withProp(cms, card.id, "expand", "circle");
  cms = {
    ...(cms as NonNullable<typeof cms>),
    lists: { [list.id]: { collectionId: "promos", limit: 10 } },
  };
  const kept = cleanPageCms(cms, new Set([list.id, card.id]));
  const bound = bindPage(
    page(kept ?? undefined),
    { collections: [promos], items: [item(1, true), item(2, false)] },
    null
  );
  const copies = bound.concept.elements[0]?.group?.elements ?? [];
  expect(copies.map((c) => c.cardLook?.media?.placement)).toEqual([
    "background",
    "background",
  ]);
  expect(copies.map((c) => c.cardLook?.media?.url)).toEqual([
    "https://x.test/1.jpg",
    "https://x.test/2.jpg",
  ]);
  expect(copies.map((c) => c.iconName)).toEqual(["Rocket01", "Rocket01"]);
  // On draws a circle; off takes it away.
  expect(copies.map((c) => Boolean(c.cardLook?.expand))).toEqual([true, false]);
});
