import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import {
  cleanup,
  host,
  kit,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

afterEach(cleanup);

const button = { ...createConceptElement("button"), text: "Book a call" };
const divider = createConceptElement("divider");
const design: PageDesign = {
  boxes: {
    [button.id]: { height: 48, width: 200, x: 40, y: 40 },
    [divider.id]: { height: 8, width: 400, x: 40, y: 200 },
  },
  concept: { ...createConcept(), elements: [button, divider] },
  height: 600,
  kitId: kit.id,
  version: 1,
  width: 1000,
};

const groups = () =>
  [
    ...host.querySelectorAll(
      ".page-builder__inspector .review-concepts__group-name"
    ),
  ].map((name) => name.textContent);
const pick = (id: string) =>
  userEvent.click(
    host.querySelector<HTMLElement>(`[data-move-id="${id}"]`) as HTMLElement
  );

it("leads with size, then gives a custom layer its type, box and fill", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await pick(button.id);
  const inspector = host.querySelector(".page-builder__inspector");
  const titles = [
    ...(inspector?.querySelectorAll(".page-builder__section > summary") ?? []),
  ].map((title) => title.textContent);
  const size = titles.findIndex((t) => t?.includes("Position and size"));
  expect(size).toBeGreaterThan(-1);
  // The layer's own fields come after its size, not before.
  const sections = [
    ...(inspector?.querySelectorAll(
      ".page-builder__section, .review-concepts__element"
    ) ?? []),
  ];
  const fields = sections.findIndex((el) =>
    el.classList.contains("review-concepts__element")
  );
  const sizeAt = sections.indexOf(
    inspector?.querySelectorAll(".page-builder__section")[size] as Element
  );
  expect(sizeAt).toBeGreaterThan(-1);
  expect(fields).toBeGreaterThan(sizeAt);
  // Its type is in Style's Text group, not repeated among its own fields.
  expect(groups()).not.toContain("Type");
  const style = [...host.querySelectorAll(".style-panel__group > summary")].map(
    (title) => title.textContent ?? ""
  );
  for (const group of ["Text", "Fill", "Corners & border", "Effects"]) {
    expect(style.some((title) => title.startsWith(group))).toBe(true);
  }
});

it("shows no type controls for a layer that draws no words", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await pick(divider.id);
  expect(groups()).not.toContain("Type");
});
