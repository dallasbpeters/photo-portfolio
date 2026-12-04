import { expect, it } from "vitest";
import { cleanPageSections } from "../../config/pageSections.js";
import {
  cleanStory,
  defaultStory,
  STORY_COUNT,
} from "../../config/pageStory.js";

it("keeps a Story's chapters, shapes, colors and count within bounds", () => {
  const story = cleanStory({
    chapters: [
      { formation: "knot", heading: "Tie", id: "a" },
      { formation: "nope", heading: "Bad shape", id: "a" },
      "junk",
    ],
    colors: ["#8b8cff", "red;}", "oklch(0.7 0.1 200)", "#fff", "#000", "#111"],
    count: 999_999,
    logo: "javascript:alert(1)",
  });
  expect(story.chapters.map((c) => c.formation)).toEqual(["knot", "scatter"]);
  expect(new Set(story.chapters.map((c) => c.id)).size).toBe(2);
  expect(story.colors).toEqual([
    "#8b8cff",
    "oklch(0.7 0.1 200)",
    "#fff",
    "#000",
  ]);
  expect(story.count).toBe(STORY_COUNT.max);
  expect(story.logo).toBe("");
});

it("gives a new Story four chapters, and keeps it as its own section type", () => {
  expect(cleanStory(undefined).chapters).toHaveLength(4);
  const [section] = cleanPageSections([
    { id: "s", placement: "story", story: defaultStory("viaskai") },
  ]);
  expect(section.placement).toBe("story");
  expect(section.story?.chapters.at(-1)?.word).toBe("viaskai");
});

it("keeps each chapter's height, width and place within bounds", () => {
  const story = cleanStory({
    chapters: [
      { align: "center", height: 9999, id: "a", valign: "start", width: 5 },
      { align: "sideways", id: "b" },
    ],
  });
  expect(story.chapters[0]).toMatchObject({
    align: "center",
    height: 400,
    valign: "start",
    width: 20,
  });
  expect(story.chapters[1]).toMatchObject({
    align: "start",
    height: 100,
    valign: "end",
    width: 50,
  });
});
