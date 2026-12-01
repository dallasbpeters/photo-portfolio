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

const text = (label: string) => ({
  ...createConceptElement("text"),
  text: label,
});
const one = text("One");
const two = text("Two");
const design: PageDesign = {
  boxes: {
    [one.id]: { height: 100, width: 200, x: 40, y: 40 },
    [two.id]: { height: 100, width: 200, x: 400, y: 200 },
  },
  concept: { ...createConcept(), elements: [one, two] },
  height: 600,
  kitId: kit.id,
  version: 1,
  width: 1000,
};

/** Presses on `target`, moves by (dx, dy) page pixels and checks the box
 * mid-drag before letting go. */
const drag = async (
  target: Element | null,
  dx: number,
  dy: number,
  options: PointerEventInit = {}
) => {
  const sheet = host.querySelector<HTMLElement>(".page-design__sheet");
  const scale = (sheet?.getBoundingClientRect().width ?? 1000) / 1000;
  const fire = (type: string, init: PointerEventInit) =>
    act(() =>
      target?.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerId: 1, ...init })
      )
    );
  await fire("pointerdown", { button: 0, clientX: 300, clientY: 300 });
  await fire("pointermove", {
    clientX: 300 + dx * scale,
    clientY: 300 + dy * scale,
    ...options,
  });
  const during = {
    guides: host.querySelectorAll(".page-builder__guide").length,
    size: host.querySelector(".page-builder__size")?.textContent,
  };
  await fire("pointerup", {});
  return during;
};

it("resizes from any side, snaps to the page and other layers, and shows guides", async () => {
  await page.viewport(1440, 900);
  vi.spyOn(HTMLElement.prototype, "setPointerCapture").mockImplementation(
    () => undefined
  );
  await mount(design);
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move One" }).click()
  );
  expect(
    [...host.querySelectorAll(".page-builder__resize")].map((handle) =>
      handle.getAttribute("data-handle")
    )
  ).toEqual(["nw", "n", "ne", "e", "se", "s", "sw", "w"]);

  // The top left handle moves the origin and keeps the far corner.
  const during = await drag(
    page
      .getByRole("button", { name: "Resize One from the top left" })
      .element(),
    -20,
    -10
  );
  expect(during.size).toBe("220 × 110");
  expect(latest?.boxes[one.id]).toMatchObject({
    height: 110,
    width: 220,
    x: 20,
    y: 30,
  });

  // Dragging the right edge near Two's left edge snaps onto it.
  const snapped = await drag(
    page.getByRole("button", { name: "Resize One from the right" }).element(),
    157,
    0
  );
  expect(snapped.guides).toBeGreaterThan(0);
  expect(latest?.boxes[one.id]).toMatchObject({ width: 380, x: 20 });

  // Holding ⌘ places freely.
  await drag(
    page.getByRole("button", { name: "Resize One from the right" }).element(),
    -3,
    0,
    { metaKey: true }
  );
  expect(latest?.boxes[one.id]?.width).toBe(377);

  // A move lands its middle on the page's middle.
  const moved = await drag(
    page.getByRole("button", { exact: true, name: "Move Two" }).element(),
    0,
    48
  );
  expect(moved.guides).toBeGreaterThan(0);
  expect(latest?.boxes[two.id]).toMatchObject({ x: 400, y: 250 });
  expect(host.querySelector(".page-builder__guide")).toBeNull();
});

it("duplicates the selected layer with ⌘D and removes it with Delete", async () => {
  await mount(design);
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move Two" }).click()
  );
  await userEvent.keyboard("{Meta>}d{/Meta}");
  const elements = latest?.concept.elements ?? [];
  expect(elements.map((el) => el.text)).toEqual(["One", "Two", "Two"]);
  const [, original, copy] = elements;
  expect(copy?.id).not.toBe(original?.id);
  expect(latest?.boxes[copy?.id ?? ""]).toMatchObject({ x: 416, y: 216 });
  await userEvent.keyboard("{Delete}");
  expect(latest?.concept.elements.map((el) => el.text)).toEqual(["One", "Two"]);
  // A field keeps its own keys.
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move One" }).click()
  );
  const field = host.querySelector<HTMLInputElement>(
    ".page-builder__inspector input"
  );
  expect(field).toBeTruthy();
  field?.focus();
  await userEvent.keyboard("{Backspace}");
  expect(latest?.concept.elements).toHaveLength(2);
});
