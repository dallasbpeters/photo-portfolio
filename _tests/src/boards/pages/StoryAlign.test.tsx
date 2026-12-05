import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { cleanPageSections } from "../../../../config/pageSections.js";
import { defaultStory } from "../../../../config/pageStory.js";
import { StorySection } from "../../../../src/boards/pages/StorySection";

it("aligns each chapter's words as the chapter says, whatever the fonts say", () => {
  const story = defaultStory();
  story.chapters[0] = {
    ...story.chapters[0],
    align: "start",
    body: "Body words",
    heading: "Left heading",
  };
  story.chapters[1] = {
    ...story.chapters[1],
    align: "end",
    body: "Other words",
    heading: "Right heading",
  };
  const [section] = cleanPageSections([
    {
      anchor: "story",
      // Fonts set for every section, centred.
      bodyFont: { fontSize: 20, textAlign: "center" },
      headingFont: { fontSize: "3rem", textAlign: "center" },
      id: "s",
      placement: "story",
      story,
    },
  ]);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<StorySection heading="h2" section={section} />));
  const align = (text: string) =>
    getComputedStyle(
      [...host.querySelectorAll<HTMLElement>("h2, p")].find(
        (el) => el.textContent === text
      ) as HTMLElement
    ).textAlign;
  expect(align("Left heading")).toBe("left");
  expect(align("Body words")).toBe("left");
  expect(align("Right heading")).toBe("right");
  expect(align("Other words")).toBe("right");
  act(() => root.unmount());
  host.remove();
});
