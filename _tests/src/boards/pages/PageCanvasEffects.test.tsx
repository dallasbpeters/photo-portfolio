import { act } from "react";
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
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

afterEach(cleanup);

const title = { ...createConceptElement("text"), text: "Hello" };
const design: PageDesign = {
  boxes: { [title.id]: { height: 100, width: 300, x: 40, y: 40 } },
  concept: { ...createConcept(), elements: [title] },
  height: 600,
  kitId: kit.id,
  version: 1,
  width: 1000,
};

it("sets a layer's opacity, hover move and appear from the Effects section", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move Hello" }).click()
  );
  await act(() => page.getByText("Effects", { exact: true }).click());
  await userEvent.fill(page.getByLabelText("Opacity %", { exact: true }), "40");
  expect(latest?.concept.elements[0]?.effects).toEqual({ opacity: 40 });

  await page.getByRole("combobox", { name: "On hover" }).click();
  await page.getByRole("option", { exact: true, name: "Move" }).click();
  expect(latest?.concept.elements[0]?.effects?.hover).toEqual({ scale: 1.05 });

  await page.getByRole("combobox", { exact: true, name: "Appear" }).click();
  await page
    .getByRole("option", { exact: true, name: "When scrolled into view" })
    .click();
  await page.getByRole("combobox", { name: "Appear preset" }).click();
  await page.getByRole("option", { exact: true, name: "Scale in" }).click();
  expect(latest?.concept.elements[0]?.effects?.appear).toEqual({
    delay: 0,
    duration: 600,
    from: { opacity: 0, scale: 0.85 },
    trigger: "inView",
  });
  // While editing, the layer rests where it was put.
  const frame = host.querySelector<HTMLElement>(
    ".page-builder__stage [data-fx-appear]"
  );
  expect(frame && getComputedStyle(frame).opacity).toBe("0.4");
});
