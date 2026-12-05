import { expect, it } from "vitest";
import {
  type ConceptStyle,
  styleElement,
  withOverrides,
} from "../../config/conceptStyle.js";
import type { ReviewConceptElement } from "../../config/reviewConcept.js";

it("keeps the words a copy of a kit card painted, over the kit's", () => {
  const style: ConceptStyle = {
    id: "landing",
    kind: "card",
    look: { wordStyles: [{ fontWeight: 700, word: 0 }] },
    name: "Landing Page",
    overridableProps: [],
  };
  const card = {
    id: "c",
    kind: "card",
    styleId: "landing",
    text: "Mission\nBetween scientific research",
  } as ReviewConceptElement;
  const painted = [{ face: { fontFamily: "serif" }, word: 1001 }];
  const next = {
    ...card,
    ...withOverrides(card, { wordStyles: painted }),
  } as ReviewConceptElement;
  expect(styleElement(next, [style]).wordStyles).toEqual(painted);
  // An untouched copy still takes the kit's.
  expect(styleElement(card, [style]).wordStyles).toEqual(style.look.wordStyles);
});
