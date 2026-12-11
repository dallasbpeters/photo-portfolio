import { expect, it } from "vitest";
import { bindPage } from "../../config/cmsBinding.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import { cleanPageDesign, type PageDesign } from "../../config/pageDesign.js";
import { cleanPageSections } from "../../config/pageSections.js";

const C = "00000000-0000-4000-8000-000000000001";
const HERO = "00000000-0000-4000-8000-000000000101";

it("fills a Stage header's opening card from the CMS item it shows", () => {
  const page: PageDesign & { cms: NonNullable<PageDesign["cms"]> } = {
    boxes: {},
    cms: {
      bindings: {},
      lists: {},
      sections: {
        menu: {
          collectionId: C,
          fields: {
            body: "body",
            heading: "headline",
            image: "image",
            linkLabel: "cta",
          },
          pick: HERO,
        },
      },
    },
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "menu",
        id: "menu",
        placement: "stage",
        stage: {
          frontCard: {
            sectionCtaLabel: "Designed button",
            sectionText: "Designed body",
            sectionTitle: "Designed",
          },
        },
      },
    ]),
    version: 1,
    width: 1000,
  };
  const content = {
    collections: [
      {
        fields: [
          { id: "headline", name: "Headline", type: "text" as const },
          { id: "body", name: "Body", type: "text" as const },
          { id: "image", name: "Image", type: "image" as const },
          { id: "cta", name: "Link text", type: "text" as const },
        ],
        id: C,
        name: "Page Sections",
        slug: "sections",
      },
    ],
    items: [
      {
        collectionId: C,
        id: HERO,
        slug: "hero",
        sortOrder: 1,
        status: "published" as const,
        title: "Hero",
        values: {
          body: "AI tools for life science workers.",
          headline: "Where knowledge becomes action.",
          image: "https://example.com/hero.jpg",
        },
      },
    ],
  };
  const stage = bindPage(page, content, null).sections?.[0]?.stage?.frontCard as
    | Record<string, unknown>
    | undefined;
  expect(stage?.sectionTitle).toBe("Where knowledge becomes action.");
  expect(stage?.sectionText).toBe("AI tools for life science workers.");
  expect(stage?.sectionImage).toBe("https://example.com/hero.jpg");
  // The item has no link text: the designed button goes.
  expect(stage?.sectionCtaLabel).toBe("");
});

it("fills a Story chapter from the CMS item it shows, leaving the others as typed", () => {
  const page: PageDesign & { cms: NonNullable<PageDesign["cms"]> } = {
    boxes: {},
    cms: {
      bindings: {},
      lists: {},
      sections: {
        "story/chapter-2": {
          collectionId: C,
          fields: { body: "body", heading: "headline" },
          pick: HERO,
        },
      },
    },
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      { anchor: "story", id: "story", placement: "story" },
    ]),
    version: 1,
    width: 1000,
  };
  const content = {
    collections: [
      {
        fields: [
          { id: "headline", name: "Headline", type: "text" as const },
          { id: "body", name: "Body", type: "text" as const },
        ],
        id: C,
        name: "Page Sections",
        slug: "sections",
      },
    ],
    items: [
      {
        collectionId: C,
        id: HERO,
        slug: "mission",
        sortOrder: 1,
        status: "published" as const,
        title: "Mission",
        values: {
          body: "Between research and decisions.",
          headline: "Mission",
        },
      },
    ],
  };
  // Kept when the page is stored: the server drops connections to nothing.
  expect(cleanPageDesign(page)?.cms?.sections?.["story/chapter-2"]).toEqual(
    page.cms.sections?.["story/chapter-2"]
  );
  const before = page.sections?.[0]?.story?.chapters ?? [];
  const chapters = bindPage(page, content, null).sections?.[0]?.story?.chapters;
  const second = chapters?.find((c) => c.id === "chapter-2");
  expect(second?.heading).toBe("Mission");
  expect(second?.body).toBe("Between research and decisions.");
  expect(chapters?.find((c) => c.id === "chapter-1")?.heading).toBe(
    before.find((c) => c.id === "chapter-1")?.heading
  );
});

it("sets an icon layer's icon from an item's Icon field", () => {
  const glyph = { ...createConceptElement("icon"), id: "glyph" };
  const page: PageDesign & { cms: NonNullable<PageDesign["cms"]> } = {
    boxes: { glyph: { height: 40, width: 40, x: 0, y: 0 } },
    cms: {
      bindings: {},
      lists: {},
      pageOf: C,
      props: { glyph: { icon: "mark" } },
    },
    concept: { ...createConcept(), elements: [glyph] },
    height: 600,
    kitId: null,
    version: 1,
    width: 1000,
  };
  const item = {
    collectionId: C,
    id: HERO,
    slug: "x",
    sortOrder: 1,
    status: "published" as const,
    title: "X",
    values: { mark: "Rocket01Icon" },
  };
  const content = {
    collections: [
      {
        fields: [{ id: "mark", name: "Icon", type: "icon" as const }],
        id: C,
        name: "Features",
        slug: "features",
      },
    ],
    items: [item],
  };
  expect(bindPage(page, content, item).concept.elements[0]?.iconName).toBe(
    "Rocket01Icon"
  );
});

it("leaves out a button its item gives no words", () => {
  const go = { ...createConceptElement("button"), id: "go", text: "Designed" };
  const page: PageDesign & { cms: NonNullable<PageDesign["cms"]> } = {
    boxes: { go: { height: 40, width: 120, x: 0, y: 0 } },
    cms: { bindings: {}, lists: {}, pageOf: C, props: { go: { text: "cta" } } },
    concept: { ...createConcept(), elements: [go] },
    height: 600,
    kitId: null,
    version: 1,
    width: 1000,
  };
  const item = (cta: string) => ({
    collectionId: C,
    id: HERO,
    slug: "x",
    sortOrder: 1,
    status: "published" as const,
    title: "X",
    values: { cta },
  });
  const content = (cta: string) => ({
    collections: [
      {
        fields: [{ id: "cta", name: "Link text", type: "text" as const }],
        id: C,
        name: "Features",
        slug: "features",
      },
    ],
    items: [item(cta)],
  });
  const [empty] = bindPage(page, content(""), item("")).concept.elements;
  expect(empty?.cmsEmpty).toBe(true);
  // A field from another collection leaves it as designed, not hidden.
  const elsewhere = {
    ...page,
    cms: { ...page.cms, props: { go: { text: "other" } } },
  };
  const [kept] = bindPage(elsewhere, content(""), item("")).concept.elements;
  expect(kept?.cmsEmpty).toBeUndefined();
  expect(kept?.text).toBe("Designed");
  const [said] = bindPage(page, content("Read more"), item("Read more")).concept
    .elements;
  expect(said?.cmsEmpty).toBeUndefined();
  expect(said?.text).toBe("Read more");
});

it("fills a button in a chapter's slot from the chapter's own item", () => {
  const go = { ...createConceptElement("button"), id: "go", text: "Designed" };
  const [story] = cleanPageSections([
    { anchor: "story", id: "story", placement: "story" },
  ]);
  const chapters = story?.story?.chapters ?? [];
  const first = chapters[0]?.id ?? "";
  const page: PageDesign & { cms: NonNullable<PageDesign["cms"]> } = {
    boxes: {},
    cms: {
      bindings: {},
      lists: {},
      props: { go: { text: "cta" } },
      sections: {
        [`story/${first}`]: { collectionId: C, fields: {}, pick: HERO },
      },
    },
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: story
      ? [
          {
            ...story,
            story: {
              ...(story.story as NonNullable<typeof story.story>),
              chapters: chapters.map((c, i) =>
                i === 0 ? { ...c, slot: { elements: [go] } } : c
              ),
            },
          },
        ]
      : [],
    version: 1,
    width: 1000,
  };
  const content = {
    collections: [
      {
        fields: [{ id: "cta", name: "Link Text", type: "text" as const }],
        id: C,
        name: "Chapters",
        slug: "chapters",
      },
    ],
    items: [
      {
        collectionId: C,
        id: HERO,
        slug: "one",
        sortOrder: 1,
        status: "published" as const,
        title: "One",
        values: { cta: "Sign up" },
      },
    ],
  };
  const [button] =
    bindPage(page, content, null).sections?.[0]?.story?.chapters[0]?.slot
      ?.elements ?? [];
  expect(button?.text).toBe("Sign up");
  expect(button?.cmsEmpty).toBeUndefined();
});
