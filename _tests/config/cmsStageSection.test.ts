import { expect, it } from "vitest";
import { bindPage } from "../../config/cmsBinding.js";
import { createConcept } from "../../config/conceptDefaults.js";
import type { PageDesign } from "../../config/pageDesign.js";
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
          fields: { body: "body", heading: "headline", image: "image" },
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
          frontCard: { sectionText: "Designed body", sectionTitle: "Designed" },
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
});
