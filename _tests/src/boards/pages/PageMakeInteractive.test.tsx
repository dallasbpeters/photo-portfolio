import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanPageDesign } from "../../../../config/pageDesign.js";
import {
  cleanup,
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

it("gives any layer a Hover state from the inspector", async () => {
  await page.viewport(1440, 900);
  await mount();
  await act(() =>
    page.getByRole("button", { exact: true, name: "Insert Button" }).click()
  );
  const before = cleanPageDesign(latest)?.concept.elements[0];
  await act(() =>
    page.getByRole("button", { name: "Add hover state" }).click()
  );
  const root = cleanPageDesign(latest)?.concept.elements[0];
  expect(root?.id).toBe(before?.id);
  expect(root?.group).toMatchObject({
    stateful: true,
    triggers: [{ from: 0, on: "hover", to: 1 }],
  });
  expect(root?.group?.elements.map((el) => el.stateName)).toEqual([
    "Default",
    "Hover",
  ]);
  // The Hover variant is selected, with its interaction listed.
  await expect
    .element(
      page.getByRole("button", { exact: true, name: "Hover", pressed: true })
    )
    .toBeVisible();
  await expect.element(page.getByText("Interactions")).toBeVisible();
});
