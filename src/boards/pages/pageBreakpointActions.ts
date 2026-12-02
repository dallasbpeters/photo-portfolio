import {
  resetBoxAt,
  withHeightAt,
  withHiddenAt,
  withStylesAt,
} from "../../../config/pageBreakpointEdit.js";
import { splitAtBreakpoint } from "../../../config/pageBreakpointStyle.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import type { NarrowBreakpoint } from "../../../config/pageRoute.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";

/** What the inspector can do to the tablet or phone layout being shown. */
export const breakpointActions = (
  page: PageDesign,
  at: NarrowBreakpoint | null,
  write: (next: PageDesign) => void
) =>
  at && {
    at,
    hide: (id: string, hidden: boolean) =>
      write(withHiddenAt(page, at, id, hidden)),
    reset: (id: string) => write(resetBoxAt(page, at, id)),
    setHeight: (height: number | null) => write(withHeightAt(page, at, height)),
  };

/**
 * A change made while tablet or phone is shown: sizes and stack layout stay
 * at that width (`page` carries them), and `shared` is what changes for
 * every width, as a patch on the desktop layer.
 */
export const patchAtBreakpoint = (
  page: PageDesign,
  at: NarrowBreakpoint | null,
  layers: ReviewConceptElement[],
  id: string | null,
  patch: Partial<ReviewConceptElement>,
  followStyle: boolean
): { page: PageDesign; shared: Partial<ReviewConceptElement> } => {
  const desktop = layers.find((layer) => layer.id === id);
  if (!(at && desktop)) {
    return { page, shared: patch };
  }
  const split = splitAtBreakpoint(
    desktop,
    page.breakpoints?.[at]?.styles ?? {},
    patch,
    followStyle
  );
  const shared: Record<string, unknown> = {};
  for (const key of new Set([
    ...Object.keys(desktop),
    ...Object.keys(split.element),
  ])) {
    const next = split.element[key as keyof ReviewConceptElement];
    if (next !== desktop[key as keyof ReviewConceptElement]) {
      shared[key] = next;
    }
  }
  return {
    page: withStylesAt(page, at, split.styles),
    shared: shared as Partial<ReviewConceptElement>,
  };
};
