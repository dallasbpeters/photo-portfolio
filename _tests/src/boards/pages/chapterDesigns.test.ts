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
