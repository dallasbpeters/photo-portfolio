import { expect, it } from "vitest";
import { cleanStory } from "../../../../config/pageStory";
import {
  chapterContent,
  chapterFromDesign,
} from "../../../../src/boards/pages/chapterDesigns";

/** A Story chapter can be any section design, and survives being saved. */

it("makes a chapter from a section design, with its components", () => {
  const chapter = chapterFromDesign("pricing", null);
  expect(chapter.formation).toBe("scatter");
  expect(chapter.heading).toBe("Pick a plan");
  expect(chapter.slot?.elements).toHaveLength(3);
  const [saved] = cleanStory({ chapters: [chapter] }).chapters;
  expect(saved?.slot?.elements).toHaveLength(3);
  expect(saved?.heading).toBe("Pick a plan");
});

it("turns an existing chapter's words and components into a design", () => {
  const faq = chapterContent("faq", null);
  expect(faq.heading).toBe("Questions, answered");
  expect(faq.slot?.elements.length).toBeGreaterThan(0);
});

it("keeps a design's eyebrow and a chapter's link through a save", () => {
  const logos = chapterFromDesign("logos", null);
  expect(logos.eyebrow).toBe("Trusted by teams at");
  const [saved] = cleanStory({
    chapters: [{ ...logos, href: "#contact", linkLabel: "Talk to us" }],
  }).chapters;
  expect(saved?.eyebrow).toBe("Trusted by teams at");
  expect(saved?.href).toBe("#contact");
  expect(saved?.linkLabel).toBe("Talk to us");
  const [, unsafe] = cleanStory({
    chapters: [logos, { ...logos, href: "javascript:alert(1)", id: "bad" }],
  }).chapters;
  expect(unsafe?.href).toBeUndefined();
});

it("leaves none of the old design's words when a chapter changes design", () => {
  const logos = chapterFromDesign("logos", null);
  const made = { ...logos, ...chapterContent("faq", null) };
  const [saved] = cleanStory({ chapters: [made] }).chapters;
  expect(saved?.eyebrow).toBeUndefined();
  expect(saved?.heading).toBe("Questions, answered");
});
