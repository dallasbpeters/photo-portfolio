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
