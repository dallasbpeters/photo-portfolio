import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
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

it("edits a placed shader's layers from the page builder", async () => {
  await page.viewport(1440, 900);
  await mount();
  await userEvent.fill(
    page.getByRole("searchbox", { name: "Search components" }),
    "Plasma"
  );
  await act(() =>
    page
      .getByRole("button", { exact: true, name: "Insert Plasma (Shader)" })
      .click()
  );
  const move = host.querySelector<HTMLButtonElement>(".page-builder__move");
  await act(() => move?.focus());

  // The board's shader controls, in the inspector.
  await vi.waitFor(() =>
    expect(host.querySelector(".shader-controls")).toBeTruthy()
  );
  // Opens the layer's settings, as on the board.
  const name = host.querySelector<HTMLButtonElement>(
    ".shader-controls .effect-row__name[aria-expanded=false]"
  );
  await act(() => name?.click());
  const before = latest?.concept.elements[0]?.shader?.layers[0]?.props;
  const range = await vi.waitFor(() => {
    const found = host.querySelector<HTMLInputElement>(
      ".shader-controls input[type=range]"
    );
    if (!found) {
      throw new Error("No shader setting shown");
    }
    return found;
  });
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set;
  const next = range.value === range.max ? range.min : range.max;
  await act(() => {
    setValue?.call(range, next);
    range.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const shader = latest?.concept.elements[0]?.shader;
  expect(shader).toMatchObject({
    layers: [{ name: "Plasma" }],
    name: "Plasma",
  });
  expect(shader?.layers[0]?.props).not.toEqual(before);
  expect(Object.values(shader?.layers[0]?.props ?? {})).toContain(Number(next));
});
