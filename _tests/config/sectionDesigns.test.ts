import { describe, expect, it } from "vitest";
import type { PageContentSection } from "../../config/pageSections.js";
import { cleanPageSections } from "../../config/pageSections.js";
import {
  designedSection,
  SECTION_DESIGNS,
} from "../../config/sectionDesigns.js";

/**
 * Every section design comes out as a Content section with its words and a
 * slot of components, and survives the page's own cleaning on save.
 */

const base: PageContentSection = {
  anchor: "section-1",
  body: "",
  eyebrow: "",
  heading: "New section",
  href: "",
  id: "s1",
  linkLabel: "",
  placement: "section",
};

describe("section designs", () => {
  it("offers a blank section and at least ten designs", () => {
    expect(SECTION_DESIGNS[0].id).toBe("blank");
    expect(SECTION_DESIGNS.length).toBeGreaterThanOrEqual(11);
    expect(designedSection(base, "blank")).toBe(base);
  });

  it.each(SECTION_DESIGNS.filter((d) => d.id !== "blank"))(
    "$label keeps its words and components through a save",
    ({ id }) => {
      const made = designedSection(base, id);
      expect(made.heading || made.eyebrow).toBeTruthy();
      expect(made.slot?.elements.length).toBeGreaterThan(0);
      const [kept] = cleanPageSections([made]);
      expect(kept?.placement).toBe("section");
      expect(kept?.slot?.elements.length).toBe(made.slot?.elements.length);
      expect(kept?.slot?.elements.map((e) => e.kind)).toEqual(
        made.slot?.elements.map((e) => e.kind)
      );
    }
  );

  it("fills a pricing card's footer with its button, and a FAQ answer under its question", () => {
    const pricing = designedSection(base, "pricing");
    const [kept] = cleanPageSections([pricing]);
    expect(kept?.slot?.elements[0]?.slots?.footer?.elements[0]?.kind).toBe(
      "button"
    );
    const [faq] = cleanPageSections([designedSection(base, "faq")]);
    expect(faq?.slot?.elements[0]?.kind).toBe("accordion");
    expect(faq?.slot?.elements[0]?.slots?.body?.elements[0]?.kind).toBe("text");
  });
});
