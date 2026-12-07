import { expect, it } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import type { ConceptStyle } from "../../config/conceptStyle.js";
import { styledPage } from "../../config/kitStyledPage.js";
import { cleanPageSections } from "../../config/pageSections.js";

/**
 * A component linked to a kit style follows the style as it is now, in the
 * page's sections and Story chapters as on its canvas: no picking it again.
 */

const style = (background: string): ConceptStyle => ({
  id: "primary",
  kind: "button",
  look: {
    background,
    color: "#ffffff",
    fontFamily: "sans",
    fontSize: 15,
    fontWeight: 600,
    lineHeight: 1.3,
    paddingX: 20,
    paddingY: 10,
    radius: 8,
  },
  name: "Primary",
});

const linked = (id: string) => ({
  ...createConceptElement("button"),
  background: "#111111",
  id,
  styleId: "primary",
  text: "Book",
});

const page = () => ({
  boxes: {},
  concept: { ...createConcept(), elements: [linked("on-canvas")] },
  height: 600,
  kitId: null,
  sections: cleanPageSections([
    {
      anchor: "s",
      id: "s",
      placement: "section",
      slot: { elements: [linked("in-section")] },
    },
    {
      anchor: "story",
      id: "story",
      placement: "story",
      story: {
        chapters: [{ id: "c1", slot: { elements: [linked("in-chapter")] } }],
      },
    },
  ]),
  version: 1 as const,
  width: 900,
});

it("draws every linked component with the kit style as it is now", () => {
  const drawn = styledPage(page(), [style("#ff0000")]);
  expect(drawn.concept.elements[0]?.background).toBe("#ff0000");
  expect(drawn.sections?.[0]?.slot?.elements[0]?.background).toBe("#ff0000");
  expect(
    drawn.sections?.[1]?.story?.chapters[0]?.slot?.elements[0]?.background
  ).toBe("#ff0000");
  // Changed in the kit, it changes again: nothing was copied for good.
  const again = styledPage(page(), [style("#00ff00")]);
  expect(again.sections?.[0]?.slot?.elements[0]?.background).toBe("#00ff00");
});

it("leaves a page alone when its kit has no styles", () => {
  const plain = page();
  expect(styledPage(plain, [])).toBe(plain);
});
