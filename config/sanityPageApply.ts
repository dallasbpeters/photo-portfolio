import { mapChildren } from "./conceptSlots.js";
import { stepsOf, withStep } from "./conceptSteps.js";
import type { FramerValue } from "./framerComponent.js";
import type { PageDesign } from "./pageDesign.js";
import { sectionHref } from "./pageSections.js";
import type { ReviewConceptElement } from "./reviewConcept.js";
import type { SanitySource } from "./sanityCms.js";
import type { SanityComponent, SitePageDoc } from "./sanityPage.js";
import { builderValueOf } from "./sanityProps.js";

/**
 * Sanity to builder: a page's `sitePage` document (sanityPage.ts) written
 * onto the page design.
 */

const applyComponent = (
  element: ReviewConceptElement,
  doc: SanityComponent | undefined,
  source: Pick<SanitySource, "dataset" | "projectId">
): ReviewConceptElement => {
  const { framer } = element;
  if (!(doc && framer)) {
    return element;
  }
  const props: Record<string, FramerValue> = { ...framer.props };
  for (const prop of doc.props ?? []) {
    const value = builderValueOf(prop, framer.props[prop.key], source);
    // Sanity fills values in; a value it lacks is never taken away.
    if (value !== undefined) {
      props[prop.key] = value;
    }
  }
  return JSON.stringify(props) === JSON.stringify(framer.props)
    ? element
    : { ...element, framer: { ...framer, props } };
};

/**
 * The page with Sanity's values written in: section words and links, and
 * every Framer prop Sanity holds. Returns the same page when nothing differs.
 */
export const applySitePage = (
  page: PageDesign,
  doc: SitePageDoc,
  source: Pick<SanitySource, "dataset" | "projectId">
): PageDesign => {
  const sectionDocs = new Map((doc.sections ?? []).map((s) => [s._key, s]));
  const sections = page.sections?.map((section) => {
    const from = sectionDocs.get(section.id);
    if (!from) {
      return section;
    }
    return {
      ...section,
      body: from.body ?? "",
      eyebrow: from.eyebrow ?? "",
      heading: from.heading ?? "",
      href: sectionHref(from.href ?? ""),
      linkLabel: from.linkLabel ?? "",
    };
  });
  const componentDocs = new Map((doc.components ?? []).map((c) => [c._key, c]));
  const visit = (element: ReviewConceptElement): ReviewConceptElement =>
    mapChildren(
      element.kind === "framer"
        ? applyComponent(element, componentDocs.get(element.id), source)
        : element,
      visit
    );
  let { concept } = page;
  for (const [index, step] of stepsOf(page.concept).entries()) {
    concept = withStep(concept, index, {
      ...step,
      elements: step.elements.map(visit),
    });
  }
  const next = {
    ...page,
    concept,
    ...(sections ? { sections } : {}),
  };
  return JSON.stringify(next) === JSON.stringify(page) ? page : next;
};
