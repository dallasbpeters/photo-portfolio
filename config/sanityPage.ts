import { mapChildren } from "./conceptSlots.js";
import { stepsOf } from "./conceptSteps.js";
import type { FramerComponent, FramerControl } from "./framerComponent.js";
import type { PageDesign } from "./pageDesign.js";
import type { ReviewConceptElement } from "./reviewConcept.js";
import type { SanitySource } from "./sanityCms.js";
import { elementDoc, mapStageElements, stageDocs } from "./sanityElements.js";
import {
  fieldChanges,
  keyedChanges,
  type SanityMutation,
} from "./sanityPatch.js";
import {
  controlsFromProps,
  propChanges,
  propDoc,
  type SanityProp,
} from "./sanityProps.js";

/**
 * A site page's content in Sanity: one `sitePage` document per page frame,
 * holding every content section and every Framer component's props. The
 * builder owns the structure (which sections and components a page has);
 * either side may change the words, pictures and settings.
 *
 * - Builder to Sanity: `pageMutations` sends only what changed in the
 *   builder since the last sync, so an edit made in Sanity meanwhile is kept.
 * - Sanity to builder: `applySitePage` writes Sanity's values onto the page.
 *
 * Props are stored generically (key, kind, a value field per kind), so a
 * newly pasted Framer component reaches Sanity with no schema change.
 *
 * Shared by the browser and the server, so it uses no browser or Node globals.
 */

export const SITE_PAGE_TYPE = "sitePage";

export interface SanityComponent {
  _key: string;
  _type: "framerComponent";
  name: string;
  /** Sanity drops an empty array, so a fetched component may have none. */
  props?: SanityProp[];
  /** A Framer component's address; the builder's own components have none. */
  url?: string;
}

export interface SanitySection {
  _key: string;
  _type: "pageSection";
  body?: string;
  eyebrow?: string;
  heading?: string;
  href?: string;
  linkLabel?: string;
  placement: string;
}

export interface SitePageDoc {
  _id: string;
  _type: typeof SITE_PAGE_TYPE;
  boardId: string;
  /** Sanity drops an empty array, so a fetched page may have none. */
  components?: SanityComponent[];
  frameId: string;
  /** The site's home page: what Presentation opens first. */
  home?: boolean;
  /** Where the page is public (route.live), absent while it is private. */
  liveUrl?: string;
  sections?: SanitySection[];
  slug: string;
  title: string;
}

const SECTION_FIELDS = [
  "eyebrow",
  "heading",
  "body",
  "linkLabel",
  "href",
] as const;

const SAFE_ID = /[^a-zA-Z0-9_-]/g;

/** The page's document id: one per board frame, and only that board's. */
export const sitePageId = (boardId: string, frameId: string) =>
  `sitePage-${boardId}-${frameId}`.replace(SAFE_ID, "_");

/**
 * A component's controls as Sanity last stored them (sanityProps.ts), or
 * none when Sanity has no props for it.
 */
export const controlsFromDoc = (
  component: SanityComponent | undefined,
  source: Pick<SanitySource, "dataset" | "projectId">
): Record<string, FramerControl> | undefined =>
  component?.props?.length
    ? controlsFromProps(component.props, source)
    : undefined;

const componentDoc = (
  element: ReviewConceptElement,
  framer: FramerComponent,
  controls: Record<string, FramerControl> | undefined
): SanityComponent => {
  const keys = [
    ...new Set([...Object.keys(controls ?? {}), ...Object.keys(framer.props)]),
  ];
  const props = keys.flatMap((key) => {
    const control = controls?.[key];
    const prop = propDoc(
      key,
      control,
      framer.props[key] ?? control?.defaultValue
    );
    return prop ? [prop] : [];
  });
  return {
    _key: element.id,
    _type: "framerComponent",
    name: element.text || framer.name,
    props,
    url: framer.url,
  };
};

const allElements = (page: PageDesign): ReviewConceptElement[] => {
  const out: ReviewConceptElement[] = [];
  const visit = (element: ReviewConceptElement): ReviewConceptElement => {
    out.push(element);
    return mapChildren(element, visit);
  };
  for (const step of stepsOf(page.concept)) {
    step.elements.map(visit);
  }
  for (const section of page.sections ?? []) {
    mapStageElements(section, visit);
  }
  return out;
};

/** The page as its Sanity document. `controlsOf` gives each Framer layer's. */
export const sitePageDoc = (
  boardId: string,
  frameId: string,
  page: PageDesign,
  controlsOf: (elementId: string) => Record<string, FramerControl> | undefined,
  /** The app's origin, for the live address; none leaves it out. */
  origin?: string
): SitePageDoc => {
  const { route } = page;
  const liveUrl =
    origin && route?.live && route.site
      ? `${origin}/s/${route.site}/${route.home ? "" : `${route.slug}/`}`
      : undefined;
  const seen = new Set<string>();
  const components = [
    ...allElements(page).flatMap((element) => {
      if (seen.has(element.id)) {
        return [];
      }
      seen.add(element.id);
      if (element.kind === "framer" && element.framer) {
        return [componentDoc(element, element.framer, controlsOf(element.id))];
      }
      const doc = elementDoc(element);
      return doc ? [doc] : [];
    }),
    ...(page.sections ?? []).flatMap(stageDocs),
  ];
  return {
    _id: sitePageId(boardId, frameId),
    _type: SITE_PAGE_TYPE,
    boardId,
    components,
    frameId,
    sections: (page.sections ?? []).map((section) => {
      const doc: SanitySection = {
        _key: section.id,
        _type: "pageSection",
        placement: section.placement,
      };
      for (const field of SECTION_FIELDS) {
        if (section[field]) {
          doc[field] = section[field];
        }
      }
      return doc;
    }),
    ...(route?.home ? { home: true } : {}),
    ...(liveUrl ? { liveUrl } : {}),
    slug: page.route?.slug ?? "",
    title: page.route?.title || page.concept.title || "Page",
  };
};

/* ------------------------------------------------------------ to Sanity */

/**
 * What to send Sanity so it holds `next`: a new document when there was
 * none, otherwise only what differs from `prev` (the last state both sides
 * agreed on). Empty when nothing changed.
 */
export const pageMutations = (
  prev: SitePageDoc | null,
  next: SitePageDoc,
  source: Pick<SanitySource, "dataset" | "projectId">
): SanityMutation[] => {
  if (!prev) {
    return [{ createIfNotExists: next }];
  }
  const id = next._id;
  const out = fieldChanges(id, "", prev, next, [
    "title",
    "slug",
    "home",
    "liveUrl",
  ]);
  out.push(
    ...keyedChanges(
      id,
      "sections",
      prev.sections ?? [],
      next.sections ?? [],
      (a, b, base) =>
        fieldChanges(id, base, a, b, [...SECTION_FIELDS, "placement"])
    ),
    ...keyedChanges(
      id,
      "components",
      prev.components ?? [],
      next.components ?? [],
      (a, b, base) => [
        ...fieldChanges(id, base, a, b, ["name", "url"]),
        ...keyedChanges(
          id,
          `${base}.props`,
          a.props ?? [],
          b.props ?? [],
          (p, q, propBase) => propChanges(id, propBase, p, q, source)
        ),
      ]
    )
  );
  return out;
};
