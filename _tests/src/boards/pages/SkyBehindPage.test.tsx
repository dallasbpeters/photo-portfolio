import "../../../../src/index.css";
import { afterEach, expect, it } from "vitest";
import { createConcept } from "../../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import {
  cleanup,
  host,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

afterEach(async () => {
  await cleanup();
});

it("draws the sky behind the whole page in the builder, as on the site", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), background: "#1d4ed8", elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "words",
        heading: "Over the sky",
        id: "w",
        placement: "section",
      },
      {
        anchor: "sky",
        id: "sky",
        placement: "sky",
        sky: {
          looks: {
            day: { stops: ["#111111", "#555555", "#999999"], tint: "" },
          },
        },
      },
    ]),
    version: 1 as const,
    width: 900,
  });
  const design = host.querySelector<HTMLElement>(".page-design--sky");
  expect(design).not.toBeNull();
  const sky = design?.querySelector<HTMLElement>(":scope > .site-sky");
  expect(getComputedStyle(sky as HTMLElement).position).toBe("absolute");
  // At the top of the page, under the canvas and the sections.
  expect(sky?.getBoundingClientRect().top).toBeCloseTo(
    design?.getBoundingClientRect().top ?? 0,
    0
  );
  // The canvas lets the sky through; below the first screen, the sky's
  // bottom color, never the page's blue.
  const sheet = host.querySelector<HTMLElement>(".page-design__sheet");
  expect(getComputedStyle(sheet as HTMLElement).backgroundColor).toBe(
    "rgba(0, 0, 0, 0)"
  );
  expect(getComputedStyle(design as HTMLElement).backgroundColor).toBe(
    "rgb(153, 153, 153)"
  );
  const words = host.querySelector<HTMLElement>("#words");
  expect(Number(getComputedStyle(words as HTMLElement).zIndex)).toBeGreaterThan(
    Number(getComputedStyle(sky as HTMLElement).zIndex)
  );
});
