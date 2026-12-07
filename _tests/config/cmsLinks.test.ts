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
