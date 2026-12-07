import { expect, it } from "vitest";
import { findLivePage } from "../../../api/_lib/liveSite.js";
import { bindPage } from "../../../config/cmsBinding.js";
import {
  createConcept,
  createConceptElement,
} from "../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../config/pageDesign.js";

/**
 * An item's own page on the live site, /s/<site>/<page>/<item>/, and a
 * card's Item page link pointing at it.
 */

const article = (slug: string, pageOf?: string): PageDesign => ({
  boxes: {},
  concept: { ...createConcept(), elements: [] },
  height: 600,
  kitId: null,
  route: { description: "", home: false, live: true, slug, title: slug },
  version: 1,
  width: 1200,
  ...(pageOf ? { cms: { bindings: {}, lists: {}, pageOf } } : {}),
});

// The board's frames, as the database hands them back.
const sql = (() =>
  Promise.resolve([
    { board_id: "b", config: { pageDesign: article("desk") }, id: "f1" },
    {
      board_id: "b",
      config: { pageDesign: article("story", "articles") },
      id: "f2",
    },
  ])) as unknown as Parameters<typeof findLivePage>[0];

it("finds a collection page for <page>/<item>, and no other page", async () => {
  const found = await findLivePage(sql, "unruly", "story/atlas-hand");
  expect(found?.frameId).toBe("f2");
  expect(found?.itemSlug).toBe("atlas-hand");
  expect(found?.templates).toEqual({ articles: "story" });
  expect(await findLivePage(sql, "unruly", "desk/atlas-hand")).toBeNull();
  expect(await findLivePage(sql, "unruly", "story/a/b")).toBeNull();
});

it("puts an item page's address on a section button's own link", () => {
  const button = {
    ...createConceptElement("button"),
    id: "more",
    text: "Read",
  };
  const list = {
    ...createConceptElement("group"),
    group: { ...createConceptElement("group").group, elements: [button] },
    id: "list",
  } as ReturnType<typeof createConceptElement>;
  const page: PageDesign = {
    ...article("desk"),
    cms: {
      bindings: {},
      links: { more: "slug" },
      lists: { list: { collectionId: "articles", limit: 10 } },
    },
    sections: [
      {
        anchor: "a",
        body: "",
        eyebrow: "",
        heading: "",
        href: "",
        id: "s",
        linkLabel: "",
        placement: "section",
        slot: { elements: [list] },
      },
    ],
  };
  const bound = bindPage(
    page,
    {
      collections: [
        { fields: [], id: "articles", name: "Articles", slug: "articles" },
      ],
      items: [
        {
          collectionId: "articles",
          id: "a1",
          slug: "atlas-hand",
          sortOrder: 0,
          status: "published",
          title: "Atlas hand",
          values: {},
        },
      ],
    },
    null,
    {
      itemSlug: (_c, item) => `story/${item.slug}`,
      pageHref: (slug) => `/s/unruly/${slug}/`,
    }
  );
  const copy = bound.sections?.[0]?.slot?.elements[0]?.group?.elements[0];
  expect(copy?.href).toBe("/s/unruly/story/atlas-hand/");
});
