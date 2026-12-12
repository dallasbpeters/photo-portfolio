import { expect, it } from "vitest";
import { bindPage, cleanPageCms } from "../../config/cmsBinding.js";
import { valueAsText } from "../../config/cmsBindProps.js";
import type { CmsCollection, CmsItem } from "../../config/cmsModel.js";
import { expandCmsPages } from "../../config/cmsSite.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import { cleanPageDesign, type PageDesign } from "../../config/pageDesign.js";
import { pagePath } from "../../config/sitePaths.js";

const blog: CmsCollection = {
  fields: [
    { id: "cover", name: "Cover", type: "image" },
    { id: "date", name: "Date", type: "date" },
    { id: "featured", name: "Featured", type: "toggle" },
  ],
  id: "blog",
  name: "Blog",
  slug: "blog",
};
const post = (n: number, extra: Partial<CmsItem> = {}): CmsItem => ({
  collectionId: "blog",
  id: `p${n}`,
  slug: `post-${n}`,
  sortOrder: n,
  status: "published",
  title: `Post ${n}`,
  values: { date: `2026-0${n}-01`, featured: n !== 2 },
  ...extra,
});
const content = {
  collections: [blog],
  items: [post(3), post(1), post(2), post(4, { status: "draft" })],
};

const title = createConceptElement("text");
const link = createConceptElement("text");
const list = {
  ...createConceptElement("group"),
  group: {
    ...createConceptElement("group").group,
    elements: [title, link],
  },
} as ReturnType<typeof createConceptElement>;
const page = (
  cms: PageDesign["cms"]
): PageDesign & {
  route: NonNullable<PageDesign["route"]>;
} => ({
  boxes: {},
  cms,
  concept: { ...createConcept(), elements: [list] },
  height: 600,
  kitId: null,
  route: { description: "", home: false, slug: "news", title: "News" },
  version: 1,
  width: 1000,
});

it("cleans page CMS settings down to elements still on the page", () => {
  const cleaned = cleanPageDesign(
    page({
      bindings: {
        gone: { field: "title", to: "text" },
        [title.id]: { field: "title", to: "text" },
      },
      lists: { [list.id]: { collectionId: "blog", limit: 999 } },
    })
  );
  expect(cleaned?.cms).toEqual({
    bindings: { [title.id]: { field: "title", to: "text" } },
    lists: { [list.id]: { collectionId: "blog", limit: 100 } },
  });
  expect(cleanPageCms({ bindings: {} }, new Set())).toBeNull();
});

it("repeats a list's template per published item, sorted, filtered and limited", () => {
  const bound = bindPage(
    page({
      bindings: { [title.id]: { field: "title", to: "text" } },
      lists: {
        [list.id]: {
          collectionId: "blog",
          limit: 2,
          onlyWhere: "featured",
          sort: { direction: "desc", field: "date" },
        },
      },
    }),
    content,
    null
  );
  const children = bound.concept.elements[0]?.group?.elements ?? [];
  expect(children.filter((_, i) => i % 2 === 0).map((el) => el.text)).toEqual([
    "Post 3",
    "Post 1",
  ]);
  expect(children.map((el) => el.id)).toEqual([
    `${title.id}~0`,
    `${link.id}~0`,
    `${title.id}~1`,
    `${link.id}~1`,
  ]);
});

it("draws a collection page per published item and links list items to them", () => {
  const listPage = {
    ...page({
      bindings: { [title.id]: { field: "title", to: "text" } },
      links: { [link.id]: "slug" },
      lists: { [list.id]: { collectionId: "blog", limit: 10 } },
    }),
  };
  const template = {
    ...page({
      bindings: { [title.id]: { field: "date", to: "text" } },
      lists: {},
      pageOf: "blog",
    }),
    concept: { ...createConcept(), elements: [title] },
    route: { description: "", home: false, slug: "blog", title: "Blog" },
  };
  const pages = expandCmsPages([listPage, template], content);
  expect(pages.map((p) => p.route.slug)).toEqual([
    "news",
    "blog/post-3",
    "blog/post-1",
    "blog/post-2",
  ]);
  expect(pages[1]?.route.title).toBe("Post 3");
  expect(pages[1]?.concept.elements[0]?.text).toBe("March 1, 2026");
  const links = Object.values(pages[0]?.links ?? {});
  expect(links).toContainEqual({ kind: "page", slug: "blog/post-1" });
  // Unsorted, a list keeps the items' own order.
  expect(pages[0]?.links?.[`${link.id}~0`]).toEqual({
    kind: "page",
    slug: "blog/post-1",
  });
  expect(
    pagePath((pages[1] as (typeof pages)[number]).route, { kind: "files" })
  ).toBe("blog--post-3.html");
  expect(
    pagePath((pages[1] as (typeof pages)[number]).route, {
      base: "/s/site",
      kind: "hosted",
    })
  ).toBe("/s/site/blog/post-3");
});

it("writes values as words", () => {
  expect(valueAsText(true)).toBe("Yes");
  expect(valueAsText("<p>One</p><p>Two<br>three</p>", "richText")).toBe(
    "One\n\nTwo\nthree"
  );
  // Paragraphs stay apart; a list's items stay on their own lines.
  expect(
    valueAsText("<p>One</p><ul><li>a</li><li>b</li></ul><p>Two</p>", "richText")
  ).toBe("One\n\na\nb\nTwo");
});
