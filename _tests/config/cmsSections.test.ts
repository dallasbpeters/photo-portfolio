import { expect, it } from "vitest";
import { bindPage, cleanPageCms } from "../../config/cmsBinding.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import type { PageDesign } from "../../config/pageDesign.js";

/** A hero showing a CMS item: the featured one, its words, picture and link. */

const content = {
  collections: [
    {
      fields: [
        { id: "summary", name: "Summary", type: "text" as const },
        { id: "photo", name: "Photo", type: "image" as const },
        { id: "featured", name: "Featured", type: "toggle" as const },
      ],
      id: "articles",
      name: "Articles",
      slug: "articles",
    },
  ],
  items: [
    ["a1", "Atlas hand", false],
    ["a2", "Digit 5", true],
  ].map(([id, title, featured], i) => ({
    collectionId: "articles",
    id: String(id),
    slug: String(id),
    sortOrder: i,
    status: "published" as const,
    title: String(title),
    values: {
      featured: Boolean(featured),
      photo: `https://img.test/${id}.jpg`,
      summary: `About ${title}`,
    },
  })),
};

const more = { ...createConceptElement("button"), id: "more", text: "Read" };
const page: PageDesign = {
  boxes: {},
  cms: {
    bindings: {},
    links: { more: "slug" },
    lists: {},
    sections: {
      hero: {
        collectionId: "articles",
        fields: {
          body: "summary",
          heading: "title",
          image: "photo",
          link: "slug",
        },
        pick: "featured",
      },
    },
  },
  concept: { ...createConcept(), elements: [] },
  height: 600,
  kitId: null,
  sections: [
    {
      anchor: "top",
      body: "Designed words",
      eyebrow: "",
      heading: "Designed heading",
      href: "",
      id: "hero",
      linkLabel: "Read it",
      placement: "hero",
      slot: { elements: [more] },
    },
  ],
  version: 1,
  width: 1200,
};

it("keeps a section's CMS settings for a section on the page", () => {
  const kept = cleanPageCms(page.cms, new Set(["hero", "more"]));
  expect(kept?.sections?.hero?.pick).toBe("featured");
  expect(cleanPageCms(page.cms, new Set(["more"]))?.sections).toBeUndefined();
});

it("fills the hero from the featured item, and its button links to it", () => {
  const bound = bindPage(page, content, null, {
    itemSlug: (_c, item) => `story/${item.slug}`,
    pageHref: (slug) => `/s/site/${slug}/`,
  });
  const hero = bound.sections?.[0];
  expect(hero?.heading).toBe("Digit 5");
  expect(hero?.body).toBe("About Digit 5");
  expect(hero?.image?.url).toBe("https://img.test/a2.jpg");
  expect(hero?.href).toBe("/s/site/story/a2/");
  expect(hero?.slot?.elements[0]?.href).toBe("/s/site/story/a2/");
});
