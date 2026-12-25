import { mapChildren } from "./conceptSlots.ts";
import { stepsOf, withStep } from "./conceptSteps.ts";
import type { FramerValue } from "./framerComponent.ts";
import type { PageDesign } from "./pageDesign.ts";
import type { ReviewConceptElement } from "./reviewConcept.ts";
import type { SanitySource } from "./sanityCms.ts";
import {
  applyElementDoc,
  applyStageDocs,
  mapStageElements,
} from "./sanityElements.ts";
import type { SanityComponent, SitePageDoc } from "./sanityPage.ts";
import { builderValueOf } from "./sanityProps.ts";
import { sectionHref } from "./sectionHref.ts";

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
 * The page with Sanity's values written in: section words and links, every
 * Framer prop, card, canvas component and Stage card Sanity holds. Returns the same page when nothing differs.
 */
export const applySitePage = (
  page: PageDesign,
  doc: SitePageDoc,
  source: Pick<SanitySource, "dataset" | "projectId">
): PageDesign => {
  const sectionDocs = new Map((doc.sections ?? []).map((s) => [s._key, s]));
  const componentDocs = new Map((doc.components ?? []).map((c) => [c._key, c]));
  const visit = (element: ReviewConceptElement): ReviewConceptElement =>
    mapChildren(
      element.kind === "framer"
        ? applyComponent(element, componentDocs.get(element.id), source)
        : applyElementDoc(element, componentDocs.get(element.id), source),
      visit
    );
  const sections = page.sections?.map((given) => {
    const section = mapStageElements(
      applyStageDocs(given, componentDocs, source),
      visit
    );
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
