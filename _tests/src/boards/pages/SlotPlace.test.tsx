import { act } from "react";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import {
  cleanup,
  host,
  kit,
  latest,
  mount,
  pickSection,
} from "../../../../src/boards/pages/pageCanvasTestHarness";
import { stageCardMarkup } from "../../../../src/components/review/stageCardMarkup";

/**
 * A section's slot sits where its place says: after the words (as before),
 * before them, or in place of the heading — a logo where "Pretext" was.
 */

afterEach(async () => {
  await cleanup();
});

const logo = () => ({
  ...createConceptElement("logo"),
  id: "pretext-logo",
  logoUrl: "https://example.com/pretext.svg",
});

const draw = async (place?: "before" | "heading") => {
  const [section] = cleanPageSections([
    {
      anchor: "hero",
      body: "Research, faster.",
      heading: "Pretext",
      id: "hero",
      placement: "section",
      slot: { elements: [logo()], ...(place ? { place } : {}) },
    },
  ]);
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: section ? [section] : [],
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  const copy = host.querySelector(".site-section__copy");
  return {
    beforeCopy:
      copy?.previousElementSibling?.classList.contains("site-section__slot") ??
      false,
    copy,
    heading: [...host.querySelectorAll("h1, h2")].some(
      (h) => h.textContent === "Pretext"
    ),
    inCopy: Boolean(copy?.querySelector('[data-element-id="pretext-logo"]')),
  };
};

it("puts a section's slot in place of its heading", async () => {
  const drawn = await draw("heading");
  expect(drawn.heading).toBe(false);
  expect(drawn.inCopy).toBe(true);
  // The logo stands first, where the heading was; the body still follows.
  expect(drawn.copy?.textContent).toContain("Research, faster.");
});

it("keeps the slot after the words unless placed", async () => {
  const drawn = await draw();
  expect(drawn.heading).toBe(true);
  expect(drawn.inCopy).toBe(false);
});

it("puts a section's slot before its words", async () => {
  const drawn = await draw("before");
  expect(drawn.heading).toBe(true);
  expect(drawn.beforeCopy).toBe(true);
});

it("puts a Stage card's slot in place of its title", () => {
  const card = {
    sectionSlot: { elements: [logo()], place: "heading" },
    sectionText: "Research, faster.",
    sectionTitle: "Pretext",
  };
  const html =
    stageCardMarkup({
      props: { frontCard: card, links: [] },
      url: "https://example.com/modules/stage-menu/StageMenu.js",
    } as never)?.front ?? "";
  expect(html).not.toContain(">Pretext<");
  expect(html).toContain("Research, faster.");
});

it("swaps the heading for the logo from under the heading's own field", async () => {
  const [section] = cleanPageSections([
    {
      anchor: "pretext",
      body: "Research, faster.",
      heading: "Pretext",
      id: "pretext",
      placement: "section",
    },
  ]);
  await page.viewport(1440, 900);
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: section ? [section] : [],
      version: 1,
      width: 1000,
    },
    { boardId: "b" }
  );
  await pickSection("Pretext");
  const swap = [...document.querySelectorAll<HTMLLabelElement>("label")].find(
    (l) => l.textContent?.includes("Show components in place of the heading")
  );
  expect(swap).toBeTruthy();
  await act(() => swap?.querySelector("input")?.click());
  await expect.poll(() => latest?.sections?.[0]?.slot?.place).toBe("heading");
  await act(() =>
    [...document.querySelectorAll<HTMLButtonElement>("button")]
      .find((b) => b.textContent === "Add the logo")
      ?.click()
  );
  await expect
    .poll(() => latest?.sections?.[0]?.slot?.elements[0]?.kind)
    .toBe("logo");
  expect(latest?.sections?.[0]?.slot?.place).toBe("heading");
});
