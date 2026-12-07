import { expect, it } from "vitest";
import { bindPage, cleanPageCms } from "../../config/cmsBinding.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import { styledPage } from "../../config/kitStyledPage.js";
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

it("keeps an item's picture on a card that follows a kit style", () => {
  const designed = "https://img.test/designed.jpg";
  const card = {
    ...createConceptElement("card"),
    cardLook: { media: { placement: "background" as const, url: designed } },
    id: "story",
    styleId: "article-card",
    text: "Designed\nBody",
  };
  const list = {
    ...createConceptElement("group"),
    group: { ...createConceptElement("group").group, elements: [card] },
    id: "list",
  } as ReturnType<typeof createConceptElement>;
  const listed: PageDesign = {
    ...page,
    cms: {
      bindings: {},
      lists: { list: { collectionId: "articles", limit: 10 } },
      props: { story: { media: "photo" } },
    },
    concept: { ...createConcept(), elements: [list] },
    sections: [],
  };
  const styles = [
    {
      id: "article-card",
      kind: "card" as const,
      look: { cardLook: { media: { placement: "background", url: designed } } },
      name: "Article",
    },
  ] as unknown as Parameters<typeof styledPage>[1];
  const shown = styledPage(bindPage(listed, content, null), styles);
  const copies = shown.concept.elements[0]?.group?.elements ?? [];
  expect(copies.map((c) => c.cardLook?.media?.url)).toEqual([
    "https://img.test/a1.jpg",
    "https://img.test/a2.jpg",
  ]);
});

it("gives each card in a list the link set on the list", () => {
  const card = { ...createConceptElement("card"), id: "story", text: "T\nB" };
  const list = {
    ...createConceptElement("group"),
    group: { ...createConceptElement("group").group, elements: [card] },
    id: "list",
  } as ReturnType<typeof createConceptElement>;
  const listed: PageDesign = {
    ...page,
    cms: {
      bindings: {},
      links: { list: "slug" },
      lists: { list: { collectionId: "articles", limit: 10 } },
    },
    sections: [
      {
        ...(page.sections?.[0] as NonNullable<PageDesign["sections"]>[number]),
        id: "s",
        slot: { elements: [list] },
      },
    ],
  };
  const bound = bindPage(listed, content, null, {
    itemSlug: (_c, item) => `story/${item.slug}`,
    pageHref: (slug) => `/s/site/${slug}/`,
  });
  const copies = bound.sections?.[0]?.slot?.elements[0]?.group?.elements ?? [];
  expect(copies.map((c) => c.href)).toEqual([
    "/s/site/story/a1/",
    "/s/site/story/a2/",
  ]);
});
