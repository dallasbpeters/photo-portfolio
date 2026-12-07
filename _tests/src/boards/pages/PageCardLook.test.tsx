import "../../../../src/index.css";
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
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

afterEach(async () => {
  await cleanup();
});

it("gives a card layer on the page a gradient from the builder", async () => {
  const card = { ...createConceptElement("card"), text: "Title\nBody" };
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [card] },
    height: 450,
    kitId: null,
    version: 1 as const,
    width: 720,
  });
  const layer = host.querySelector<HTMLButtonElement>(".page-builder__layer");
  await act(() => layer?.click());
  await page.getByRole("combobox", { name: "Card gradient" }).click();
  await page.getByRole("option", { name: "Linear gradient" }).click();
  await expect
    .poll(() => latest?.concept.elements[0]?.cardLook?.fill?.kind)
    .toBe("linear");
  await expect
    .poll(
      () =>
        host.querySelector<HTMLElement>(".review-concepts__card-preview")?.style
          .background
    )
    .toContain("linear-gradient");
});

it("gives a card in a section's slot a gradient from the builder", async () => {
  const card = { ...createConceptElement("card"), text: "Title\nBody" };
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "s",
        heading: "S",
        id: "s",
        placement: "section",
        slot: { elements: [card] },
      },
    ]),
    version: 1 as const,
    width: 900,
  });
  document
    .querySelector<HTMLButtonElement>(
      'section.review-concepts__element[aria-label="card"] button[aria-expanded="false"]'
    )
    ?.click();
  await page.getByRole("combobox", { name: "Card gradient" }).click();
  await page.getByRole("option", { name: "Linear gradient" }).click();
  await expect
    .poll(() => latest?.sections?.[0]?.slot?.elements[0]?.cardLook?.fill?.kind)
    .toBe("linear");
  await expect
    .poll(
      () =>
        host.querySelector<HTMLElement>("#s .review-concepts__card-preview")
          ?.style.background
    )
    .toContain("linear-gradient");
});
