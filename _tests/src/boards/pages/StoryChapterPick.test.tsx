import { afterEach, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import {
  cleanup,
  host,
  kit,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

/**
 * A click on a Story chapter opens that chapter in the panel, its fields
 * first and the Story's own settings folded; a click on a component in a
 * chapter opens the component.
 */

afterEach(async () => {
  await cleanup();
});

const mountStory = async () => {
  const card = {
    ...createConceptElement("card"),
    id: "chapter-card",
    text: "Card\nbody",
  };
  const [story] = cleanPageSections([
    { anchor: "story", id: "story", placement: "story" },
  ]);
  const chapters = (story?.story?.chapters ?? []).map((c, i) => ({
    ...c,
    heading: `Heading ${i + 1}`,
    ...(i === 1 ? { slot: { elements: [card] } } : {}),
  }));
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: story
        ? [
            {
              ...story,
              story: {
                ...(story.story as NonNullable<typeof story.story>),
                chapters,
              },
            },
          ]
        : [],
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
};

const dock = () => document.querySelector<HTMLElement>(".section-dock");

const sectionTitles = () =>
  [...(dock()?.querySelectorAll("details.page-builder__section") ?? [])].map(
    (d) =>
      `${d.querySelector("h2")?.textContent}:${(d as HTMLDetailsElement).open ? "open" : "closed"}`
  );

it("opens the chapter clicked, its fields first, the Story's settings folded", async () => {
  await mountStory();
  const third = [
    ...host.querySelectorAll<HTMLElement>(
      ".site-story__chapter h2, .site-story__chapter h1"
    ),
  ].find((h) => h.textContent === "Heading 3");
  expect(third).toBeTruthy();
  third?.scrollIntoView({ block: "center" });
  await userEvent.click(third as HTMLElement);
  await expect
    .poll(() => dock()?.getAttribute("aria-label"))
    .toBe("Story properties");
  const titles = sectionTitles();
  expect(titles).toContain("Story settings:closed");
  expect(titles.some((t) => t.startsWith("Chapter 3: Heading 3:open"))).toBe(
    true
  );
});

it("opens a component clicked inside a chapter", async () => {
  await mountStory();
  const card = host.querySelector<HTMLElement>(
    '[data-element-id="chapter-card"] > *'
  );
  card?.scrollIntoView({ block: "center" });
  await userEvent.click(card as HTMLElement);
  await expect
    .poll(() => dock()?.getAttribute("aria-label"))
    .toBe("Card properties");
});
