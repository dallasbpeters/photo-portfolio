import "../../../../src/index.css";
import { afterEach, expect, it } from "vitest";
import { createConcept } from "../../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import { withSharedSectionStyle } from "../../../../config/sectionShared.js";
import {
  cleanup,
  host,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

afterEach(async () => {
  await cleanup();
});

const section = (id: string) => ({
  anchor: id,
  eyebrow: "Ready when you are",
  heading: "Start today",
  id,
  placement: "section" as const,
});

it("draws a section's eyebrow in its own font, saved with the section", async () => {
  const sections = cleanPageSections([
    {
      ...section("cta"),
      eyebrowFont: {
        color: "#ff0000",
        fontFamily: "Courier New",
        fontSize: 20,
      },
    },
  ]);
  expect(sections[0]?.eyebrowFont?.fontFamily).toBe("Courier New");
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections,
    version: 1 as const,
    width: 900,
  });
  const eyebrow = host.querySelector<HTMLElement>(
    "#cta .site-section__eyebrow"
  );
  const drawn = getComputedStyle(eyebrow as HTMLElement);
  expect(drawn.fontFamily).toContain("Courier New");
  expect(drawn.color).toBe("rgb(255, 0, 0)");
  expect(Number.parseFloat(drawn.fontSize)).toBeGreaterThan(14);
});

it("sets the eyebrow font on every section at once", () => {
  const font = { fontFamily: "Georgia" };
  const all = withSharedSectionStyle(
    cleanPageSections([section("a"), section("b")]),
    { eyebrowFont: font }
  );
  expect(all.map((s) => s.eyebrowFont?.fontFamily)).toEqual([
    "Georgia",
    "Georgia",
  ]);
});
