import type { CmsCollection, CmsItem, CmsValue } from "./cmsModel.js";
import { linkTextKey } from "./cmsModel.js";
import type { FramerValue } from "./framerComponent.js";
import type { PageLink } from "./pageRoute.js";
import type { PageContentSection } from "./pageSections.js";

/**
 * A section (a hero among them) showing a CMS item: which item, and which
 * of its fields fill the section's eyebrow, heading, text, background
 * picture and link. The section's own components (a card, a button) read
 * the same item (cmsBinding.ts bindPage).
 */

/** The section's words and picture, each filled from a field. */
export const SECTION_CMS_PARTS = [
  "eyebrow",
  "heading",
  "body",
  "image",
  "link",
  "linkLabel",
] as const;
export type SectionCmsPart = (typeof SECTION_CMS_PARTS)[number];

export const SECTION_CMS_LABELS: Record<SectionCmsPart, string> = {
  body: "Text",
  eyebrow: "Eyebrow",
  heading: "Heading",
  image: "Background",
  link: "Link",
  linkLabel: "Link text",
};

/**
 * Which item: the page's own (a collection page's), the first published of
 * a collection, the first featured one (a toggle field set on), or one item
 * by id.
 */
export type SectionCmsPick = "page" | "first" | "featured" | string;

export interface SectionCms {
  /** The collection to show from; absent uses the page's own item. */
  collectionId?: string;
  fields: Partial<Record<SectionCmsPart, string>>;
  /** For a collection: "first", "featured", or an item's id. */
  pick?: SectionCmsPick;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export const cleanSectionCms = (raw: unknown): SectionCms | null => {
  if (!isRecord(raw)) {
    return null;
  }
  const fields: Partial<Record<SectionCmsPart, string>> = {};
  const given = isRecord(raw.fields) ? raw.fields : {};
  for (const part of SECTION_CMS_PARTS) {
    const field = given[part];
    if (typeof field === "string" && field) {
      fields[part] = field.slice(0, 40);
    }
  }
  const collectionId =
    typeof raw.collectionId === "string" && raw.collectionId
      ? raw.collectionId.slice(0, 64)
      : undefined;
  if (!(collectionId || Object.keys(fields).length)) {
    return null;
  }
  return {
    ...(collectionId ? { collectionId } : {}),
    fields,
    ...(collectionId && typeof raw.pick === "string" && raw.pick
      ? { pick: raw.pick.slice(0, 64) }
      : {}),
  };
};

/** The item a section shows, or null when it has none to show. */
export const sectionItem = (
  binding: SectionCms,
  content: { collections: readonly CmsCollection[]; items: readonly CmsItem[] },
  pageItem: CmsItem | null
): CmsItem | null => {
  if (!binding.collectionId) {
    return pageItem;
  }
  const published = content.items
    .filter(
      (i) => i.collectionId === binding.collectionId && i.status === "published"
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const pick = binding.pick ?? "first";
  if (pick === "first") {
    return published[0] ?? null;
  }
  if (pick === "featured") {
    const collection = content.collections.find(
      (c) => c.id === binding.collectionId
    );
    const toggles = (collection?.fields ?? [])
      .filter((f) => f.type === "toggle")
      .map((f) => f.id);
    return (
      published.find((i) => toggles.some((t) => i.values[t] === true)) ??
      published[0] ??
      null
    );
  }
  return published.find((i) => i.id === pick) ?? null;
};

const HTTPS_URL = /^https:\/\//i;

/**
 * The Stage header draws its card from its own settings, not the section's
 * words (stageHeader.ts): which setting each part fills.
 */
export const STAGE_CMS_PROPS: Partial<Record<SectionCmsPart, string>> = {
  body: "sectionText",
  heading: "sectionTitle",
  image: "sectionImage",
  link: "sectionCtaUrl",
  linkLabel: "sectionCtaLabel",
};

/** Each part's name on a Stage header's card. */
export const STAGE_CMS_LABELS: Partial<Record<SectionCmsPart, string>> = {
  body: "Body",
  heading: "Title",
  image: "Card image",
  link: "Button link",
  linkLabel: "Button text",
};

/** Where the opening card's settings live in a Stage header's (stageControls.ts). */
export const STAGE_FRONT_CARD = "frontCard";

/** A Stage header's settings with its opening card's filled parts put in. */
const filledStage = (
  section: PageContentSection,
  filled: PageContentSection,
  fields: SectionCms["fields"]
): PageContentSection["stage"] => {
  const front = section.stage?.[STAGE_FRONT_CARD];
  const stage: Record<string, FramerValue> =
    front && typeof front === "object" && !Array.isArray(front)
      ? { ...(front as Record<string, FramerValue>) }
      : {};
  for (const [part, prop] of Object.entries(STAGE_CMS_PROPS)) {
    if (!(prop && fields[part as SectionCmsPart])) {
      continue;
    }
    const value = {
      body: filled.body,
      heading: filled.heading,
      image: filled.image?.url ?? "",
      link: filled.href,
      linkLabel: filled.linkLabel,
    }[part];
    // A connected text part is the item's, empty or not: an empty link text
    // takes the designed button away. A picture or link only when there is one.
    if (
      value ||
      part === "linkLabel" ||
      part === "heading" ||
      part === "body"
    ) {
      stage[prop] = value ?? "";
    }
  }
  return { ...section.stage, [STAGE_FRONT_CARD]: stage };
};

/** The section with its parts filled from the item's fields. */
export const fillSection = (
  section: PageContentSection,
  binding: SectionCms,
  item: CmsItem,
  read: {
    link: (field: string) => PageLink | null;
    pageHref?: (slug: string) => string;
    value: (field: string) => CmsValue;
    words: (field: string) => string;
  }
): PageContentSection => {
  const { fields } = binding;
  const { link, pageHref, value, words } = read;
  const next = { ...section };
  if (fields.eyebrow) {
    next.eyebrow = words(fields.eyebrow);
  }
  if (fields.heading) {
    next.heading = words(fields.heading);
  }
  if (fields.body) {
    next.body = words(fields.body);
  }
  if (fields.linkLabel) {
    next.linkLabel = words(fields.linkLabel);
  } else if (fields.link && fields.link !== "slug") {
    // A link field's own words, when no other field gives the link text.
    const own = words(linkTextKey(fields.link));
    if (own) {
      next.linkLabel = own;
    }
  }
  const picture = fields.image ? value(fields.image) : null;
  if (typeof picture === "string" && HTTPS_URL.test(picture)) {
    next.image = {
      fit: "cover",
      opacity: 100,
      position: "center",
      ...section.image,
      url: picture,
    };
  }
  const target = fields.link ? link(fields.link) : null;
  if (target?.kind === "url") {
    next.href = target.url;
  } else if (target?.kind === "page" && pageHref) {
    next.href = pageHref(target.slug);
  }
  if (section.placement === "stage") {
    next.stage = filledStage(section, next, fields);
  }
  return item ? next : section;
};

/**
 * A Story chapter's CMS connection is kept with the sections' (PageCms
 * sections), under the section and chapter together: chapter ids repeat
 * from one Story to another ("chapter-1").
 */
export const chapterCmsKey = (sectionId: string, chapterId: string): string =>
  `${sectionId}/${chapterId}`;

/** A chapter's words, picture-less, filled from its item as a section's are. */
export const fillChapter = <
  C extends {
    body: string;
    eyebrow?: string;
    heading: string;
    href?: string;
    linkLabel?: string;
  },
>(
  chapter: C,
  section: PageContentSection,
  binding: SectionCms,
  item: CmsItem,
  read: Parameters<typeof fillSection>[3]
): C => {
  const filled = fillSection(
    {
      ...section,
      body: chapter.body,
      eyebrow: chapter.eyebrow ?? "",
      heading: chapter.heading,
      href: chapter.href ?? "",
      linkLabel: chapter.linkLabel ?? "",
      placement: "section",
    },
    binding,
    item,
    read
  );
  return {
    ...chapter,
    body: filled.body,
    eyebrow: filled.eyebrow,
    heading: filled.heading,
    href: filled.href,
    linkLabel: filled.linkLabel,
  };
};
