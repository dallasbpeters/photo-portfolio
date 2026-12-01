import { expect, it } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import { copyLayers, pasteLayers } from "../../config/pageClipboard.js";
import type { PageDesign } from "../../config/pageDesign.js";
import { MAX_CONCEPT_ELEMENTS } from "../../config/reviewConcept.js";

const el = createConceptElement("text");
const page: PageDesign = {
  boxes: { [el.id]: { height: 100, width: 300, x: 900, y: 10 } },
  concept: { ...createConcept(), elements: [el] },
  height: 400,
  kitId: "kit",
  version: 1,
  width: 1000,
};

it("copies only selected layers, with their boxes", () => {
  expect(copyLayers(page, [el], [])).toBeNull();
  expect(copyLayers(page, [el], [el.id])?.layers).toEqual([
    { box: page.boxes[el.id], element: el },
  ]);
});

it("keeps a paste on a smaller page and refuses one that won't fit", () => {
  const clip = copyLayers(page, [el], [el.id]);
  if (!clip) {
    throw new Error("no clip");
  }
  const small = { ...page, width: 390 };
  const pasted = pasteLayers(small, [], clip);
  expect(pasted?.boxes[pasted.ids[0] ?? ""]).toMatchObject({
    width: 300,
    x: 90,
  });
  const full = Array.from({ length: MAX_CONCEPT_ELEMENTS }, () =>
    createConceptElement("text")
  );
  expect(pasteLayers(page, full, clip)).toBeNull();
});
