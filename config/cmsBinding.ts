import {
  bindOne,
  bindProps,
  fieldType,
  LOCAL_LINK,
  valueAsText,
  WEB_URL,
} from "./cmsBindProps.js";
import {
  CMS_HREF,
  cmsHref,
  cmsHrefItem,
  fixedLink,
  holdsLinks,
  PAGE_HREF,
  pageHrefSlug,
  resolveCmsLinks,
  withReferenceTitles,
} from "./cmsLinks.js";
import {
  type CmsCollection,
  type CmsItem,
  fieldValue,
  linkTextKey,
} from "./cmsModel.js";
import { type CmsPropFields, cleanCmsProps } from "./cmsProps.js";
import {
  chapterCmsKey,
  cleanSectionCms,
  fillChapter,
  fillSection,
  type SectionCms,
  sectionItem,
} from "./cmsSections.js";
import { withStateAliases } from "./cmsStateAliases.js";
import { mapChildren } from "./conceptSlots.js";
import type { PageDesign } from "./pageDesign.js";
import type { PageLink } from "./pageRoute.js";
import type { PageContentSection } from "./pageSections.js";
import type { ReviewConceptElement } from "./reviewConcept.js";
import { mapSectionElements } from "./sectionElements.js";

/**
 * How a page reads the CMS, Framer style:
 *
 * - a binding puts a field's value into a layer: its words, its picture or
 *   where it links;
 * - a collection list is a group whose children are a template, repeated
 *   once per item, each copy bound to its own item;
 * - a collection page is a page drawn once per item, at
 *   `<page slug>/<item slug>`, its bindings reading that item.
 *
 * Kept on the page design beside its links, by element id, so the design
 * itself never changes when the content does.
 */

/**
 * Marks the bound page carries for tabs that filter a list (cmsTabs.ts): a
 * list copy's own value and its list, and the lists a tabs component
 * filters. Drawn as data attributes; never stored.
 */
declare module "./reviewConcept.js" {
  interface ReviewConceptElement {
    /** A button whose words come from an item that has none: not drawn. */
    cmsEmpty?: boolean;
    cmsFilters?: string;
    cmsList?: string;
    cmsTag?: string;
  }
}

export type CmsBindTarget = "text" | "image";

export interface CmsBinding {
  field: string;
  to: CmsBindTarget;
}

export interface CmsListSort {
  direction: "asc" | "desc";
  /** A field id, or "title"; absent keeps the items' own order. */
  field: string;
}

export interface CmsList {
  collectionId: string;
  /** The field the tabs match, by id, or "title". */
  filterField?: string;
  /**
   * A tabs component that filters the list: a tab shows the items whose
   * `filterField` reads as its name; a tab named "All…" shows them all.
   */
  filterTabs?: string;
  limit: number;
  /** How many items to skip first: 1 starts the list at its second item. */
  offset?: number;
  /** Only items whose toggle field is on, when set. */
  onlyWhere?: string;
  sort?: CmsListSort;
}

export interface PageCms {
  /** A layer's words or picture from a field, by element id. */
  bindings: Record<string, CmsBinding>;
  /** Where a layer links: a link field, or "slug" for the item's page. */
  links?: Record<string, string>;
  lists: Record<string, CmsList>;
  /** The collection this page is the template for, if any. */
  pageOf?: string;
  /** A component's props, each from a field, by element id (cmsProps.ts). */
  props?: Record<string, CmsPropFields>;
  /** A section's item and parts, by section id (cmsSections.ts). */
  sections?: Record<string, SectionCms>;
}

export interface CmsContent {
  collections: readonly CmsCollection[];
  items: readonly CmsItem[];
}

export const MAX_LIST_ITEMS = 100;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const TARGETS: CmsBindTarget[] = ["text", "image"];

const cleanBinding = (raw: unknown): CmsBinding | null =>
  isRecord(raw) &&
  typeof raw.field === "string" &&
  raw.field &&
  TARGETS.includes(raw.to as CmsBindTarget)
    ? { field: raw.field.slice(0, 40), to: raw.to as CmsBindTarget }
    : null;

const cleanSort = (raw: unknown): CmsListSort | undefined =>
  isRecord(raw) && typeof raw.field === "string"
    ? {
        direction: raw.direction === "desc" ? "desc" : "asc",
        field: raw.field.slice(0, 40),
      }
    : undefined;

const cleanList = (raw: unknown): CmsList | null => {
  if (!isRecord(raw) || typeof raw.collectionId !== "string") {
    return null;
  }
  const sort = cleanSort(raw.sort);
  const limit =
    typeof raw.limit === "number" && Number.isFinite(raw.limit)
      ? Math.max(1, Math.min(MAX_LIST_ITEMS, Math.round(raw.limit)))
      : 10;
  const offset =
    typeof raw.offset === "number" && Number.isFinite(raw.offset)
      ? Math.max(0, Math.min(MAX_LIST_ITEMS, Math.round(raw.offset)))
      : 0;
  return {
    collectionId: raw.collectionId.slice(0, 64),
    limit,
    ...(offset ? { offset } : {}),
    ...(typeof raw.onlyWhere === "string" && raw.onlyWhere
      ? { onlyWhere: raw.onlyWhere.slice(0, 40) }
      : {}),
    ...(sort ? { sort } : {}),
    ...(typeof raw.filterTabs === "string" &&
    raw.filterTabs &&
    typeof raw.filterField === "string" &&
    raw.filterField
      ? {
          filterField: raw.filterField.slice(0, 40),
          filterTabs: raw.filterTabs.slice(0, 64),
        }
      : {}),
  };
};

/** Each entry cleaned, kept only for elements still on the page. */
const cleanById = <T>(
  value: unknown,
  ids: ReadonlySet<string>,
  clean: (raw: unknown) => T | null
): Record<string, T> => {
  const out: Record<string, T> = {};
  for (const [id, raw] of Object.entries(isRecord(value) ? value : {})) {
    const entry = ids.has(id) ? clean(raw) : null;
    if (entry) {
      out[id] = entry;
    }
  }
  return out;
};

/** Stored CMS settings for a page, kept only for elements still on it. */
export const cleanPageCms = (
  value: unknown,
  ids: ReadonlySet<string>
): PageCms | null => {
  if (!isRecord(value)) {
    return null;
  }
  const bindings = cleanById(value.bindings, ids, cleanBinding);
  const links = cleanById(value.links, ids, (raw) =>
    typeof raw === "string" && raw ? raw.slice(0, 100) : null
  );
  const lists = cleanById(value.lists, ids, cleanList);
  const props = cleanById(value.props, ids, cleanCmsProps);
  const hasProps = Object.keys(props).length > 0;
  const sections = cleanById(value.sections, ids, cleanSectionCms);
  const hasSections = Object.keys(sections).length > 0;
  const pageOf =
    typeof value.pageOf === "string" && value.pageOf
      ? value.pageOf.slice(0, 64)
      : undefined;
  const hasLinks = Object.keys(links).length > 0;
  if (
    !(
      Object.keys(bindings).length ||
      Object.keys(lists).length ||
      hasLinks ||
      hasProps ||
      hasSections ||
      pageOf
    )
  ) {
    return null;
  }
  return {
    bindings,
    lists,
    ...(hasLinks ? { links } : {}),
    ...(hasProps ? { props } : {}),
    ...(hasSections ? { sections } : {}),
    ...(pageOf ? { pageOf } : {}),
  };
};

/** An item's link target: a URL field, or the item's own page. */
const linkFor = (
  field: string,
  item: CmsItem,
  collection: CmsCollection | undefined,
  itemSlug?: (collection: CmsCollection, item: CmsItem) => string | null
): PageLink | null => {
  if (field === "slug" && collection && itemSlug) {
    const slug = itemSlug(collection, item);
    return slug ? { kind: "page", slug } : null;
  }
  const value = fieldValue(item, field);
  return typeof value === "string" ? pageLinkOf(value) : null;
};

/**
 * A link field's value as a page link: a site page or a CMS item kept by
 * name (LinkPicker), mail, or an address, path or #section as it is.
 */
const pageLinkOf = (value: string): PageLink | null => {
  if (PAGE_HREF.test(value)) {
    return { kind: "page", slug: pageHrefSlug(value) };
  }
  if (CMS_HREF.test(value)) {
    return { itemId: cmsHrefItem(value), kind: "item" };
  }
  if (value.startsWith("mailto:")) {
    return { email: value.slice(7), kind: "email" };
  }
  return WEB_URL.test(value) || LOCAL_LINK.test(value)
    ? { kind: "url", url: value }
    : null;
};

/**
 * What binding adds to a layer beyond its fields: the lists a tabs
 * component filters (cmsTabs.ts), and an item's web address as the layer's
 * own href, which is how a component in a section links.
 */
const boundMarks = (
  filters: string[] | undefined,
  link: PageLink | null,
  pageHref?: (slug: string) => string
): Partial<ReviewConceptElement> => ({
  ...(filters ? { cmsFilters: filters.join(" ") } : {}),
  ...(link?.kind === "url" ? { href: link.url } : {}),
  ...(link?.kind === "page" && pageHref ? { href: pageHref(link.slug) } : {}),
  // One CMS item's page: found as the page is drawn (cmsLinks.ts).
  ...(link?.kind === "item" ? { href: cmsHref(link.itemId) } : {}),
  ...(link?.kind === "email" ? { href: `mailto:${link.email}` } : {}),
});

/** The items a list shows, in its order. */
export const listItems = (list: CmsList, content: CmsContent): CmsItem[] => {
  const shown = content.items.filter(
    (item) =>
      item.collectionId === list.collectionId &&
      item.status === "published" &&
      (!list.onlyWhere || fieldValue(item, list.onlyWhere) === true)
  );
  const { sort } = list;
  const ordered = sort
    ? [...shown].sort((a, b) => {
        const x = fieldValue(a, sort.field);
        const y = fieldValue(b, sort.field);
        const cmp =
          typeof x === "number" && typeof y === "number"
            ? x - y
            : String(x ?? "").localeCompare(String(y ?? ""));
        return sort.direction === "desc" ? -cmp : cmp;
      })
    : [...shown].sort((a, b) => a.sortOrder - b.sortOrder);
  const skip = list.offset ?? 0;
  return ordered.slice(skip, skip + list.limit);
};

export interface BindOptions {
  /** The route slug of an item's own page, for links bound to its slug. */
  itemSlug?: (collection: CmsCollection, item: CmsItem) => string | null;
  /**
   * A page's address on the site, by its route slug: given, an item-page
   * link also goes on a section component's own href (the live site).
   */
  pageHref?: (slug: string) => string;
}

/** A CMS link to one item's page, as `cms.links` keeps it: "item:<id>". */
export const ITEM_LINK = "item:";

/**
 * Where a CMS link setting goes: "item:<id>" is one item's page whatever the
 * item around it; a field is read from the item around it.
 */
const linkOfField = (
  field: string | undefined,
  current: CmsItem | null,
  collection: CmsCollection | undefined,
  options: BindOptions
): PageLink | null => {
  const fixed = fixedLink(field);
  if (fixed) {
    return fixed;
  }
  return field && current
    ? linkFor(field, current, collection, options.itemSlug)
    : null;
};

/**
 * A Story's chapters, each filled from the CMS item it shows, if any, and
 * the components in its slot read that same item: a button in a chapter
 * shows its chapter's link text, not the section's. A chapter with no item
 * of its own reads the section's (`fallback`).
 */
const withChapterItems = (
  section: PageContentSection,
  cms: PageCms,
  content: CmsContent,
  item: CmsItem | null,
  readerFor: (shown: CmsItem) => Parameters<typeof fillSection>[3],
  fillSlot: (
    elements: ReviewConceptElement[],
    shown: CmsItem | null
  ) => ReviewConceptElement[],
  fallback: CmsItem | null
): PageContentSection => {
  const { story } = section;
  if (!story) {
    return section;
  }
  const chapters = story.chapters.map((chapter) => {
    const binding = cms.sections?.[chapterCmsKey(section.id, chapter.id)];
    const shown = binding ? sectionItem(binding, content, item) : null;
    const filled =
      binding && shown
        ? fillChapter(chapter, section, binding, shown, readerFor(shown))
        : chapter;
    const reads = shown ?? fallback;
    return {
      ...filled,
      ...(filled.slot
        ? {
            slot: {
              ...filled.slot,
              elements: fillSlot(filled.slot.elements, reads),
            },
          }
        : {}),
      ...(filled.headingSlot
        ? {
            headingSlot: {
              ...filled.headingSlot,
              elements: fillSlot(filled.headingSlot.elements, reads),
            },
          }
        : {}),
    };
  });
  return { ...section, story: { ...story, chapters } };
};

/**
 * A button that takes a link field's link, and reads no words of its own
 * from the CMS, says the link's own text ("Sign up").
 */
const linkWords = (
  element: ReviewConceptElement,
  linkField: string | undefined,
  item: CmsItem | null,
  props: CmsPropFields | undefined
): ReviewConceptElement => {
  if (!(element.kind === "button" && linkField && item) || props?.text) {
    return element;
  }
  const words = fieldValue(item, linkTextKey(linkField));
  return typeof words === "string" && words
    ? { ...element, text: words }
    : element;
};

/** The section with its chapters' slots set aside (their own items fill them). */
const withoutChapterSlots = (
  section: PageContentSection
): PageContentSection =>
  section.story
    ? {
        ...section,
        story: {
          ...section.story,
          chapters: section.story.chapters.map(
            ({ headingSlot: _heading, slot: _slot, ...chapter }) => chapter
          ),
        },
      }
    : section;

/**
 * The page as a visitor sees it: bindings filled from `item` (on a
 * collection page) and every collection list repeated over its items.
 * Elements with no item to read keep what the designer put in them.
 */
export const bindPage = (
  page: PageDesign & { cms?: PageCms },
  content: CmsContent,
  item: CmsItem | null,
  options: BindOptions = {}
): PageDesign => {
  if (!page.cms) {
    // No bindings, but links to CMS items still find their pages.
    return resolveCmsLinks(page, content, options);
  }
  // A Hover or Pressed state reads what its Default state reads.
  const cms = withStateAliases(page.cms, page);
  const links: Record<string, PageLink> = { ...page.links };
  // Each tabs component's lists to filter, by the tabs' id.
  const tabsFilter = new Map<string, string[]>();
  for (const [listId, list] of Object.entries(cms.lists)) {
    if (list.filterTabs) {
      tabsFilter.set(list.filterTabs, [
        ...(tabsFilter.get(list.filterTabs) ?? []),
        listId,
      ]);
    }
  }
  const collectionOf = (id: string | undefined) =>
    content.collections.find((c) => c.id === id);
  // A list's copies are told apart by a suffix on every id, so each keeps
  // its own link and the page stays the same from one render to the next.
  const fill = (
    element: ReviewConceptElement,
    current: CmsItem | null,
    suffix: string,
    /** A list's link, which each of its copies takes unless it has its own. */
    listLink?: string
  ): ReviewConceptElement => {
    const id = `${element.id}${suffix}`;
    const designed = page.links?.[element.id];
    if (suffix && designed) {
      links[id] = designed;
    }
    const list = cms.lists[element.id];
    if (list && element.group) {
      const template = element.group.elements;
      const collection = collectionOf(list.collectionId);
      const copies = listItems(list, content).flatMap((entry, i) =>
        template.map((child) => {
          // The list's link, unless something inside the copy links on its
          // own: a link may not hold another link.
          const copy = fill(
            child,
            entry,
            `${suffix}~${i}`,
            holdsLinks(child, cms.links) ? undefined : cms.links?.[element.id]
          );
          if (!list.filterTabs) {
            return copy;
          }
          // The value its list's tabs match it by (cmsTabs.ts).
          const named = withReferenceTitles(entry, collection, content);
          const tag =
            list.filterField === "title"
              ? entry.title
              : valueAsText(
                  fieldValue(named, list.filterField ?? ""),
                  fieldType(collection, list.filterField ?? "")
                );
          return { ...copy, cmsList: element.id, cmsTag: tag };
        })
      );
      return {
        ...element,
        group: { ...element.group, elements: copies },
        id,
      };
    }
    const binding = cms.bindings[element.id];
    const collection = collectionOf(current?.collectionId);
    const words = current
      ? withReferenceTitles(current, collection, content)
      : null;
    const bound =
      binding && words ? bindOne(element, binding, words, collection) : element;
    const next = words
      ? bindProps(bound, cms.props?.[element.id], words, collection)
      : bound;
    const linkField = cms.links?.[element.id] ?? listLink;
    const link = linkOfField(linkField, current, collection, options);
    if (link) {
      links[id] = link;
    }
    const filters = tabsFilter.get(element.id);
    const worded = linkWords(next, linkField, current, cms.props?.[element.id]);
    return {
      ...mapChildren(worded, (child) => fill(child, current, suffix)),
      ...boundMarks(filters, link, options.pageHref),
      id,
    };
  };
  const { steps } = page.concept;
  const concept = {
    ...page.concept,
    elements: page.concept.elements.map((el) => fill(el, item, "")),
    ...(steps
      ? {
          steps: steps.map((step) => ({
            ...step,
            elements: step.elements.map((el) => fill(el, item, "")),
          })),
        }
      : {}),
  };
  // Components in sections' slots and Story chapters read the CMS too: the
  // section's own item when it shows one (cmsSections.ts), else the page's.
  // How a section (or a Story chapter) reads the item it shows.
  const readerFor = (shown: CmsItem) => ({
    link: (field: string) =>
      linkFor(field, shown, collectionOf(shown.collectionId), options.itemSlug),
    pageHref: options.pageHref,
    value: (field: string) => fieldValue(shown, field),
    words: (field: string) =>
      valueAsText(
        fieldValue(
          withReferenceTitles(shown, collectionOf(shown.collectionId), content),
          field
        ),
        fieldType(collectionOf(shown.collectionId), field)
      ),
  });
  const sections = page.sections?.map((section) => {
    const binding = cms.sections?.[section.id];
    const shown = binding ? sectionItem(binding, content, item) : item;
    const filled =
      binding && shown
        ? fillSection(section, binding, shown, readerFor(shown))
        : section;
    const told = withChapterItems(
      filled,
      cms,
      content,
      item,
      readerFor,
      (elements, its) => elements.map((el) => fill(el, its, "")),
      shown
    );
    // The rest of the section's components read its item; the chapters'
    // slots, filled above, are left as they are.
    const rest = mapSectionElements(withoutChapterSlots(told), (el) =>
      fill(el, shown, "")
    );
    return told.story ? { ...rest, story: told.story } : rest;
  });
  return resolveCmsLinks(
    {
      ...page,
      concept,
      ...(sections ? { sections } : {}),
      ...(Object.keys(links).length ? { links } : {}),
    },
    content,
    options
  );
};
