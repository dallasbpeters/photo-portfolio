import { freshIds } from "./conceptSteps.js";
import { boxOf, type PageBox, type PageDesign } from "./pageDesign.js";
import {
  MAX_CONCEPT_ELEMENTS,
  type ReviewConceptElement,
} from "./reviewConcept.js";

/**
 * Copy and paste for page layers. A copy keeps each layer with its box, so
 * pasting onto another page puts it where it was; pasting where the
 * originals still are nudges the copies so they don't hide under them.
 */
export interface LayerClip {
  layers: { box: PageBox; element: ReviewConceptElement }[];
}

const OFFSET = 16;

export const copyLayers = (
  page: PageDesign,
  elements: ReviewConceptElement[],
  selection: string[]
): LayerClip | null => {
  const layers = elements.flatMap((element, i) =>
    selection.includes(element.id)
      ? [{ box: boxOf(page, element.id, i), element }]
      : []
  );
  return layers.length ? { layers } : null;
};

/** The page's layers with the clip added on top, or null when it won't fit. */
export const pasteLayers = (
  page: PageDesign,
  elements: ReviewConceptElement[],
  clip: LayerClip
): {
  boxes: Record<string, PageBox>;
  elements: ReviewConceptElement[];
  ids: string[];
} | null => {
  if (elements.length + clip.layers.length > MAX_CONCEPT_ELEMENTS) {
    return null;
  }
  const here = new Set(elements.map((el) => el.id));
  const nudge = clip.layers.some(({ element }) => here.has(element.id))
    ? OFFSET
    : 0;
  const boxes: Record<string, PageBox> = {};
  const copies = clip.layers.map(({ box, element }) => {
    const copy = freshIds(element);
    const width = Math.min(box.width, page.width);
    const height = Math.min(box.height, page.height);
    boxes[copy.id] = {
      ...box,
      height,
      width,
      x: Math.max(0, Math.min(page.width - width, box.x + nudge)),
      y: Math.max(0, Math.min(page.height - height, box.y + nudge)),
    };
    return copy;
  });
  return {
    boxes,
    elements: [...elements, ...copies],
    ids: copies.map((el) => el.id),
  };
};
