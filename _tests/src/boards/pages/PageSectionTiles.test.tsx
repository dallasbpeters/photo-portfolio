import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import {
  cleanup,
  host,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

afterEach(async () => {
  await cleanup();
});

it("shows each section design as a picture of itself in Insert, and adds it on a click", async () => {
  await page.viewport(1440, 1000);
  await mount({
    boxes: {},
    concept: {
      ...createConcept(),
      background: "#102030",
      color: "#f4f1ea",
      elements: [],
    },
    height: 400,
    kitId: null,
    version: 1,
    width: 900,
  });
  const tiles = [...host.querySelectorAll<HTMLButtonElement>(".section-tile")];
  const designs = tiles.filter((t) => t.dataset.kind === "design");
  // Every design is drawn: its own section, in the page's colors.
  expect(designs.length).toBeGreaterThan(5);
  for (const tile of designs) {
    expect(
      tile.querySelector(".section-tile__page .site-section")
    ).toBeTruthy();
  }
  const pageStyle = designs[0]?.querySelector<HTMLElement>(
    ".section-tile__page"
  );
  expect(pageStyle?.style.background).toBe("rgb(16, 32, 48)");
  // Shrunk to fit its tile.
  const frame = designs[0]?.querySelector(".section-tile__frame");
  expect(frame?.getBoundingClientRect().width).toBeLessThan(400);
  // The types are icons, not pictures.
  expect(tiles.some((t) => t.dataset.kind === "type")).toBe(true);
  const faq = tiles.find((t) =>
    t.getAttribute("aria-label")?.startsWith("Insert FAQ")
  );
  await act(() => faq?.click());
  expect(latest?.sections).toHaveLength(1);
});
