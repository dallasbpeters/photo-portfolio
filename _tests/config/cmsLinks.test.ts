import { expect, it } from "vitest";
import { bindPage } from "../../config/cmsBinding.js";
import { cmsHref, hasCmsLinks } from "../../config/cmsLinks.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import { cleanHref } from "../../config/conceptLink.js";
import type { PageDesign } from "../../config/pageDesign.js";
import { cleanLink } from "../../config/pageRoute.js";
import { sectionHref } from "../../config/sectionHref.js";

/** Any link can go to one CMS item's own page, kept by the item's id. */

const content = {
  collections: [
    { fields: [], id: "articles", name: "Articles", slug: "articles" },
  ],
  items: [
    {
      collectionId: "articles",
      id: "a1",
      slug: "atlas-hand",
      sortOrder: 0,
      status: "published" as const,
      title: "Atlas hand",
      values: {},
    },
  ],
};
const options = {
  itemSlug: (_c: unknown, item: { slug: string }) => `story/${item.slug}`,
  pageHref: (slug: string) => `/s/site/${slug}/`,
};

it("keeps a CMS item link wherever a link is cleaned", () => {
  expect(cleanHref("cms:a1")).toBe("cms:a1");
  expect(sectionHref("cms:a1")).toBe("cms:a1");
  expect(cleanLink({ itemId: "a1", kind: "item" })).toEqual({
    itemId: "a1",
    kind: "item",
  });
  expect(cleanHref("cms:<script>")).toBe("");
});

it("turns every kind of CMS item link into the item's page, with no bindings", () => {
  const button = {
    ...createConceptElement("button"),
    href: cmsHref("a1"),
    id: "b",
  };
  const layer = { ...createConceptElement("text"), id: "t" };
  const page: PageDesign = {
    boxes: {},
    concept: { ...createConcept(), elements: [layer] },
    height: 600,
    kitId: null,
    links: { t: { itemId: "a1", kind: "item" } },
    sections: [
      {
        anchor: "s",
        body: "",
        eyebrow: "",
        heading: "",
        href: cmsHref("a1"),
        id: "s",
        linkLabel: "Read",
        placement: "section",
        slot: { elements: [button] },
      },
    ],
    version: 1,
    width: 1200,
  };
  expect(hasCmsLinks(page)).toBe(true);
  const bound = bindPage(page, content, null, options as never);
  expect(bound.links?.t).toEqual({ kind: "page", slug: "story/atlas-hand" });
  expect(bound.sections?.[0]?.href).toBe("/s/site/story/atlas-hand/");
  expect(bound.sections?.[0]?.slot?.elements[0]?.href).toBe(
    "/s/site/story/atlas-hand/"
  );
});

it("links to one chosen item, and keeps a list's link off a card that holds links", () => {
  const more = { ...createConceptElement("button"), id: "more", text: "Full" };
  const card = {
    ...createConceptElement("card"),
    id: "story",
    slots: { footer: { elements: [more] } },
    text: "T\nB",
  };
  const list = {
    ...createConceptElement("group"),
    group: { ...createConceptElement("group").group, elements: [card] },
    id: "list",
  } as ReturnType<typeof createConceptElement>;
  const chosen = { ...createConceptElement("button"), id: "pick", text: "Go" };
  const page: PageDesign = {
    boxes: {},
    cms: {
      bindings: {},
      links: { list: "slug", more: "slug", pick: "item:a1" },
      lists: { list: { collectionId: "articles", limit: 10 } },
    },
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: [
      {
        anchor: "s",
        body: "",
        eyebrow: "",
        heading: "",
        href: "",
        id: "s",
        linkLabel: "",
        placement: "section",
        slot: { elements: [list, chosen] },
      },
    ],
    version: 1,
    width: 1200,
  };
  const bound = bindPage(page, content, null, options as never);
  const [boundList, boundPick] = bound.sections?.[0]?.slot?.elements ?? [];
  expect(boundPick?.href).toBe("/s/site/story/atlas-hand/");
  const copy = boundList?.group?.elements[0];
  // The card itself does not link: its Full button does.
  expect(copy?.href).toBeUndefined();
  expect(copy?.slots?.footer?.elements[0]?.href).toBe(
    "/s/site/story/atlas-hand/"
  );
});

it("links to a site page by its slug, wherever a link is set", () => {
  expect(cleanHref("page:the-wire")).toBe("page:the-wire");
  expect(sectionHref("page:the-wire")).toBe("page:the-wire");
  expect(cleanHref("page:Bad Slug")).toBe("");
  const button = {
    ...createConceptElement("button"),
    href: "page:the-wire",
    id: "b",
  };
  const chosen = { ...createConceptElement("button"), id: "pick" };
  const page: PageDesign = {
    boxes: {},
    cms: { bindings: {}, links: { pick: "page:desk" }, lists: {} },
    concept: { ...createConcept(), elements: [button, chosen] },
    height: 600,
    kitId: null,
    sections: [
      {
        anchor: "s",
        body: "",
        eyebrow: "",
        heading: "",
        href: "page:the-wire",
        id: "s",
        linkLabel: "Read",
        placement: "section",
        slot: { elements: [] },
      },
    ],
    version: 1,
    width: 1200,
  };
  expect(hasCmsLinks(page)).toBe(true);
  const bound = bindPage(page, content, null, options as never);
  expect(bound.concept.elements[0]?.href).toBe("/s/site/the-wire/");
  expect(bound.sections?.[0]?.href).toBe("/s/site/the-wire/");
  expect(bound.links?.pick).toEqual({ kind: "page", slug: "desk" });
});
