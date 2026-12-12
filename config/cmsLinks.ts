import { type CmsCollection, type CmsItem, referencedIds } from "./cmsModel.js";
import { mapChildren } from "./conceptSlots.js";
import { stepsOf } from "./conceptSteps.js";
import type { FramerValue } from "./framerComponent.js";
import type { PageDesign } from "./pageDesign.js";
import type { PageLink } from "./pageRoute.js";
import type { PageContentSection } from "./pageSections.js";
import type { ReviewConceptElement } from "./reviewConcept.js";
import { mapSectionElements } from "./sectionElements.js";

/**
 * A link to one CMS item's own page, wherever a link is set: a component's
 * href and a section's link as `cms:<item id>`, a page layer's link as
 * { kind: "item" }. The item, not its address, is kept, so a changed slug
 * or template page still lands; the address is put in as the page is drawn
 * (cmsBinding.ts bindPage).
 */

export const CMS_HREF = /^cms:[\w:.-]{1,80}$/;

export const cmsHref = (itemId: string): string => `cms:${itemId}`;

export const isCmsHref = (value: unknown): value is string =>
  typeof value === "string" && CMS_HREF.test(value);

export const cmsHrefItem = (href: string): string => href.slice(4);

/**
 * A link to one of the site's pages, by its route slug, as `page:<slug>`:
 * put in as the page's address on the site where it is drawn, so the same
 * link works on the live site, an exported site and a custom domain.
 */
export const PAGE_HREF = /^page:[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const pageHref = (slug: string): string => `page:${slug}`;

export const isPageHref = (value: unknown): value is string =>
  typeof value === "string" && PAGE_HREF.test(value);

export const pageHrefSlug = (href: string): string => href.slice(5);

/** A link set by a "Links to" choice: a CMS item's page, or a site page. */
export const fixedLink = (field: string | undefined): PageLink | null => {
  if (field?.startsWith("item:")) {
    return { itemId: field.slice(5), kind: "item" };
  }
  return field && isPageHref(field)
    ? { kind: "page", slug: pageHrefSlug(field) }
    : null;
};

export interface CmsLinkContent {
  collections: readonly CmsCollection[];
  items: readonly CmsItem[];
}

export interface CmsLinkOptions {
  /** An item's page, by route slug: "<template page>/<item>". */
  itemSlug?: (collection: CmsCollection, item: CmsItem) => string | null;
  /** A route slug's address on the site. */
  pageHref?: (slug: string) => string;
}

/** True when the page holds a link to a CMS item anywhere. */
export const hasCmsLinks = (page: PageDesign): boolean => {
  const text = JSON.stringify({
    concept: page.concept,
    links: page.links,
    sections: page.sections,
  });
  return (
    text.includes('"cms:') ||
    text.includes('"page:') ||
    text.includes('"kind":"item"')
  );
};

/** The route slug of an item's page, or null when it has none. */
const slugOfItem = (
  itemId: string,
  content: CmsLinkContent,
  options: CmsLinkOptions
): string | null => {
  const item = content.items.find((i) => i.id === itemId);
  const collection = content.collections.find(
    (c) => c.id === item?.collectionId
  );
  return item && collection
    ? (options.itemSlug?.(collection, item) ?? null)
    : null;
};

/** A `cms:` address as the item page's, or "#" where it has none here. */
const hrefFor = (
  href: string,
  content: CmsLinkContent,
  options: CmsLinkOptions
): string => {
  const slug = slugOfItem(cmsHrefItem(href), content, options);
  if (!slug) {
    return "#";
  }
  return options.pageHref ? options.pageHref(slug) : `/${slug}/`;
};

/** A `page:` address as that page's, on the site where it is drawn. */
const siteHref = (href: string, options: CmsLinkOptions): string => {
  const slug = pageHrefSlug(href);
  return options.pageHref ? options.pageHref(slug) : `/${slug}/`;
};

/** An href as its address: CMS item and site page links resolved. */
const resolvedHref = (
  href: string | undefined,
  content: CmsLinkContent,
  options: CmsLinkOptions
): string | undefined => {
  if (isCmsHref(href)) {
    return hrefFor(href, content, options);
  }
  return isPageHref(href) ? siteHref(href, options) : href;
};

/** Where a Stage header keeps a link: a card's button, a panel row's own. */
const STAGE_LINK_KEYS = new Set(["href", "link", "sectionCtaUrl"]);

/** Every card link in a Stage header's settings (its cards, its links panel). */
const stageLinks = (
  value: FramerValue,
  resolve: (href: string) => string | undefined
): FramerValue => {
  if (Array.isArray(value)) {
    return value.map((v) => stageLinks(v, resolve));
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) =>
      STAGE_LINK_KEYS.has(key) && typeof v === "string"
        ? [key, resolve(v) ?? v]
        : [key, stageLinks(v, resolve)]
    )
  );
};

/**
 * A section's own links beyond its components': a Story chapter's link, and
 * each card's in a Stage header (its opening card, its links panel's cards).
 */
const withPartLinks = (
  section: PageContentSection,
  resolve: (href: string) => string | undefined
): PageContentSection => ({
  ...section,
  ...(section.stage
    ? {
        stage: stageLinks(section.stage, resolve) as typeof section.stage,
      }
    : {}),
  ...(section.story
    ? {
        story: {
          ...section.story,
          chapters: section.story.chapters.map((chapter) =>
            chapter.href
              ? { ...chapter, href: resolve(chapter.href) ?? chapter.href }
              : chapter
          ),
        },
      }
    : {}),
});

/** The page with every CMS item link turned into its item page's address. */
export const resolveCmsLinks = (
  page: PageDesign,
  content: CmsLinkContent,
  options: CmsLinkOptions
): PageDesign => {
  if (!hasCmsLinks(page)) {
    return page;
  }
  const visit = (element: ReviewConceptElement): ReviewConceptElement => {
    const next = mapChildren(element, visit);
    const href = resolvedHref(next.href, content, options);
    return href === next.href ? next : { ...next, href };
  };
  const links: Record<string, PageLink> = {};
  for (const [id, link] of Object.entries(page.links ?? {})) {
    if (link.kind === "item") {
      const slug = slugOfItem(link.itemId, content, options);
      if (slug) {
        links[id] = { kind: "page", slug };
      }
    } else {
      links[id] = link;
    }
  }
  const { steps } = page.concept;
  return {
    ...page,
    concept: {
      ...page.concept,
      elements: page.concept.elements.map(visit),
      ...(steps
        ? {
            steps: stepsOf(page.concept).map((step) => ({
              ...step,
              elements: step.elements.map(visit),
            })),
          }
        : {}),
    },
    ...(page.links ? { links } : {}),
    ...(page.sections
      ? {
          sections: page.sections.map((section) => {
            const mapped = mapSectionElements(section, visit);
            const href = resolvedHref(mapped.href, content, options);
            const linked = withPartLinks(mapped, (h) =>
              resolvedHref(h, content, options)
            );
            return href === mapped.href
              ? linked
              : { ...linked, href: href ?? "" };
          }),
        }
      : {}),
  };
};

/**
 * An item with each reference field holding its item's title, for words: a
 * Category set to another item reads as that item's name, not its id.
 */
export const withReferenceTitles = (
  item: CmsItem,
  collection: CmsCollection | undefined,
  content: CmsLinkContent
): CmsItem => {
  const refs =
    collection?.fields.filter(
      (f) => f.type === "reference" || f.type === "references"
    ) ?? [];
  if (refs.length === 0) {
    return item;
  }
  const values = { ...item.values };
  for (const field of refs) {
    const id = values[field.id];
    if (field.type === "references") {
      // Several items: their titles, in the field's order.
      const titles = referencedIds(id)
        .map((one) => content.items.find((other) => other.id === one)?.title)
        .filter(Boolean);
      if (titles.length) {
        values[field.id] = titles.join(", ");
      }
      continue;
    }
    const target =
      typeof id === "string"
        ? content.items.find((other) => other.id === id)
        : undefined;
    if (target) {
      values[field.id] = target.title;
    }
  }
  return { ...item, values };
};

/** True when something inside the element links on its own. */
export const holdsLinks = (
  element: ReviewConceptElement,
  links: Record<string, string> | undefined
): boolean => {
  let found = false;
  const visit = (child: ReviewConceptElement): ReviewConceptElement => {
    if (child !== element && (child.href || links?.[child.id])) {
      found = true;
    }
    return mapChildren(child, visit);
  };
  visit(element);
  return found;
};
