import { expect, it } from "vitest";
import { bindPage } from "../../config/cmsBinding.js";
import {
  cleanItem,
  cleanValue,
  linkTextKey,
  linkTitleKey,
} from "../../config/cmsModel.js";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import type { PageDesign } from "../../config/pageDesign.js";
import { cleanPageSections } from "../../config/pageSections.js";

const link = { id: "more", name: "Read next", type: "link" as const };

it("keeps every kind of link a CMS link field can hold, and nothing unsafe", () => {
  for (const kept of [
    "page:about",
    "cms:00000000-0000-4000-8000-000000000102",
    "#contact",
    "/pricing",
    "https://example.com/a",
    "mailto:hello@example.com",
    "tel:+15551234",
  ]) {
    expect(cleanValue(link, kept)).toBe(
      kept.startsWith("https") ? new URL(kept).href : kept
    );
  }
  expect(cleanValue(link, "javascript:alert(1)")).toBeNull();
  expect(cleanValue(link, "")).toBeNull();
});

it("keeps an icon field's icon name, and nothing else", () => {
  const icon = { id: "glyph", name: "Icon", type: "icon" as const };
  expect(cleanValue(icon, "Tick02Icon")).toBe("Tick02Icon");
  expect(cleanValue(icon, "<svg>")).toBeNull();
  expect(cleanValue(icon, "")).toBeNull();
});

const C = "00000000-0000-4000-8000-000000000001";
const collection = { fields: [link], id: C, name: "Offers", slug: "offers" };

it("keeps a link field's text and title beside its address", () => {
  const item = cleanItem(collection, {
    id: "i1",
    title: "Offer",
    values: {
      more: "/signup",
      [linkTextKey("more")]: "Sign up",
      [linkTitleKey("more")]: "Start a free account",
      stray: "dropped",
    },
  });
  expect(item?.values).toEqual({
    more: "/signup",
    "more.text": "Sign up",
    "more.title": "Start a free account",
  });
});

it("gives a button that takes a link field's link that link's text", () => {
  const go = { ...createConceptElement("button"), id: "go", text: "Designed" };
  const page: PageDesign & { cms: NonNullable<PageDesign["cms"]> } = {
    boxes: { go: { height: 40, width: 120, x: 0, y: 0 } },
    cms: { bindings: {}, links: { go: "more" }, lists: {}, pageOf: C },
    concept: { ...createConcept(), elements: [go] },
    height: 600,
    kitId: null,
    version: 1,
    width: 1000,
  };
  const item = {
    collectionId: C,
    id: "i1",
    slug: "offer",
    sortOrder: 1,
    status: "published" as const,
    title: "Offer",
    values: { more: "/signup", "more.text": "Sign up" },
  };
  const [button] = bindPage(
    page,
    { collections: [collection], items: [item] },
    item
  ).concept.elements;
  expect(button?.text).toBe("Sign up");
});

it("turns a picked page into its address on Stage cards and Story chapters", () => {
  const [stage, story] = cleanPageSections([
    {
      anchor: "menu",
      id: "menu",
      placement: "stage",
      stage: {
        frontCard: { sectionCtaUrl: "page:pricing", sectionTitle: "Hi" },
        links: [
          {
            label: "About",
            link: "page:about",
            sectionCtaUrl: "page:about",
            sectionTitle: "About",
          },
        ],
      },
    },
    { anchor: "story", id: "story", placement: "story" },
  ]);
  const chapters = story?.story?.chapters ?? [];
  const page: PageDesign = {
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: [
      stage as NonNullable<typeof stage>,
      {
        ...(story as NonNullable<typeof story>),
        story: {
          ...(story?.story as NonNullable<NonNullable<typeof story>["story"]>),
          chapters: chapters.map((c, i) =>
            i === 0 ? { ...c, href: "page:contact" } : c
          ),
        },
      },
    ],
    version: 1,
    width: 1000,
  };
  const bound = bindPage(page, { collections: [], items: [] }, null);
  const front = bound.sections?.[0]?.stage?.frontCard as Record<
    string,
    unknown
  >;
  const [first] = (bound.sections?.[0]?.stage?.links ?? []) as Record<
    string,
    unknown
  >[];
  expect(front.sectionCtaUrl).toBe("/pricing/");
  expect(first?.sectionCtaUrl).toBe("/about/");
  expect(first?.link).toBe("/about/");
  expect(bound.sections?.[1]?.story?.chapters[0]?.href).toBe("/contact/");
});

it("turns each repeated card's corner circle on or off from its item's toggle", () => {
  const promos = {
    fields: [
      { id: "circle", name: "Card corner circle", type: "toggle" as const },
    ],
    id: C,
    name: "Promos",
    slug: "promos",
  };
  const item = (n: number, circle: boolean) => ({
    collectionId: C,
    id: `p${n}`,
    slug: `p-${n}`,
    sortOrder: n,
    status: "published" as const,
    title: `Promo ${n}`,
    values: { circle },
  });
  // Designed with its circle on: an item turns it off.
  const card = {
    ...createConceptElement("card"),
    cardLook: {
      expand: {
        color: "#c7f19d",
        corner: "top-right" as const,
        icon: "#111111",
        size: 52,
      },
    },
    id: "promo",
    text: "A\nB",
  };
  const list = {
    ...createConceptElement("group"),
    group: { ...createConceptElement("group").group, elements: [card] },
    id: "list",
  } as ReturnType<typeof createConceptElement>;
  const [story] = cleanPageSections([
    { anchor: "story", id: "story", placement: "story" },
  ]);
  const chapters = story?.story?.chapters ?? [];
  const page: PageDesign & { cms: NonNullable<PageDesign["cms"]> } = {
    boxes: {},
    cms: {
      bindings: {},
      lists: { list: { collectionId: C, limit: 10 } },
      props: { promo: { expand: "circle" } },
    },
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: [
      {
        ...(story as NonNullable<typeof story>),
        story: {
          ...(story?.story as NonNullable<NonNullable<typeof story>["story"]>),
          chapters: chapters.map((c, i) =>
            i === 0 ? { ...c, slot: { elements: [list] } } : c
          ),
        },
      },
    ],
    version: 1,
    width: 1000,
  };
  // The third item never had its toggle touched: nothing saved, shown as Off.
  const untouched = { ...item(3, false), values: {} };
  const bound = bindPage(
    page,
    {
      collections: [promos],
      items: [item(1, true), item(2, false), untouched],
    },
    null
  );
  const copies =
    bound.sections?.[0]?.story?.chapters[0]?.slot?.elements[0]?.group
      ?.elements ?? [];
  expect(copies.map((c) => Boolean(c.cardLook?.expand))).toEqual([
    true,
    false,
    false,
  ]);
});
