import "../../../../src/index.css";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import { navInsetOf } from "../../../../config/pageNavInset.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import {
  cleanup,
  host,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

/** Sections make room for a side nav docked on the page's left. */

const nav = { ...createConceptElement("panel"), text: "" };
const design = (x: number, width: number): PageDesign => ({
  boxes: { [nav.id]: { height: 600, width, x, y: 0 } },
  concept: { ...createConcept(), elements: [nav] },
  height: 900,
  kitId: null,
  sections: cleanPageSections([
    { heading: "Hero words", id: "h", placement: "hero" },
    { heading: "On your desk", id: "s", placement: "section" },
  ]),
  version: 1,
  width: 1440,
});

it("finds a docked nav, and ignores a wide or floating panel", () => {
  expect(navInsetOf(design(0, 360))).toBe("25.000%");
  expect(navInsetOf(design(300, 360))).toBeNull();
  expect(navInsetOf(design(0, 900))).toBeNull();
  expect(navInsetOf({ ...design(0, 360), width: 390 })).toBeNull();
});

it("starts every section right of the nav", async () => {
  await page.viewport(1600, 1000);
  await mount(design(0, 360));
  const sheet = host.querySelector<HTMLElement>(".page-design__sheet");
  const left = sheet?.getBoundingClientRect().left ?? 0;
  const width = sheet?.getBoundingClientRect().width ?? 1;
  const navRight = left + width * 0.25;
  for (const selector of [".site-section--hero", ".site-section--section"]) {
    const section = host.querySelector<HTMLElement>(selector);
    expect(section, selector).not.toBeNull();
    expect(
      Math.round(section?.getBoundingClientRect().left ?? 0),
      selector
    ).toBeGreaterThanOrEqual(Math.round(navRight) - 1);
  }
  await cleanup();
});
