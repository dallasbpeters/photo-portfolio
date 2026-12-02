import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import {
  cleanup,
  closed,
  host,
  kit,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";
import { zoomStep } from "../../../../src/boards/pages/pageZoom";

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

const press = (key: string, init: KeyboardEventInit = {}) =>
  act(() =>
    host
      .querySelector(".page-builder")
      ?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key, ...init })
      )
  );
const selectedName = () =>
  host.querySelector(".page-builder__selected span")?.textContent ?? null;
const layerRow = (name: string) =>
  [...host.querySelectorAll<HTMLButtonElement>(".page-builder__layer")].find(
    (row) => row.textContent?.endsWith(name)
  );

it("steps out of a selection with Escape before it closes the builder", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await act(() => layerRow("One")?.click());
  expect(selectedName()).toBe("One");

  await press("Escape");
  expect(closed).not.toHaveBeenCalled();
  expect(host.querySelector(".page-builder__selection")).toBeNull();

  await press("Escape");
  expect(closed).toHaveBeenCalledOnce();
});

it("groups with ⌘G, goes in with Enter and back out with Escape", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await act(() => layerRow("One")?.click());
  await press("g", { code: "KeyG", metaKey: true });
  const group = latest?.concept.elements.find((el) => el.kind === "group");
  expect(group?.group?.elements.map((el) => el.text)).toEqual(["One"]);

  await press("Enter");
  expect(selectedName()).toBe("One");
  await press("Escape");
  expect(selectedName()).toBe(group?.text || null);
  expect(closed).not.toHaveBeenCalled();

  await press("G", { code: "KeyG", metaKey: true, shiftKey: true });
  expect(latest?.concept.elements.some((el) => el.kind === "group")).toBe(
    false
  );
});

it("restacks with ⌘] and ⌘[, all the way with ⌥", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await act(() => layerRow("One")?.click());
  await press("]", { code: "BracketRight", metaKey: true });
  expect(latest?.concept.elements.map((el) => el.text)).toEqual(["Two", "One"]);
  await press("“", { altKey: true, code: "BracketLeft", metaKey: true });
  expect(latest?.concept.elements.map((el) => el.text)).toEqual(["One", "Two"]);
});

it("zooms to fixed stops, 100% with ⌘0 and back to fit with ⇧1", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const zoom = () => host.querySelector(".page-builder__zoom")?.textContent;
  const sheetWidth = () =>
    host.querySelector(".page-design__sheet")?.getBoundingClientRect().width;
  expect(zoom()).toBe("Fit");

  await press("0", { metaKey: true });
  expect(zoom()).toBe("100%");
  expect(sheetWidth()).toBeCloseTo(1000, 0);

  await press("=", { metaKey: true });
  expect(zoom()).toBe("150%");
  expect(sheetWidth()).toBeCloseTo(1500, 0);

  await press("!", { code: "Digit1", shiftKey: true });
  expect(zoom()).toBe("Fit");
  expect(sheetWidth()).toBeLessThan(1000);

  expect(zoomStep(0.6, 1)).toBe(0.67);
  expect(zoomStep(0.6, -1)).toBe(0.5);
  expect(zoomStep(4, 1)).toBe(4);
});

it("scrubs a number by dragging its label", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await act(() => layerRow("One")?.click());
  const label = [
    ...host.querySelectorAll<HTMLElement>(".page-builder__scrub"),
  ].find((el) => el.textContent === "X");
  vi.spyOn(HTMLElement.prototype, "setPointerCapture").mockImplementation(
    () => undefined
  );
  const pointer = (type: string, clientX: number, shiftKey = false) =>
    act(() =>
      label?.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          button: 0,
          clientX,
          pointerId: 1,
          shiftKey,
        })
      )
    );
  await pointer("pointerdown", 100);
  await pointer("pointermove", 112);
  expect(latest?.boxes?.[one.id]?.x).toBe(52);
  await pointer("pointermove", 103, true);
  expect(latest?.boxes?.[one.id]?.x).toBe(70);
  await pointer("pointerup", 103);
  await pointer("pointermove", 200);
  expect(latest?.boxes?.[one.id]?.x).toBe(70);
});

// React builds enter and leave from over and out, so those are what fire.
it("lights a layer on the canvas while its row is pointed at, and back", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const row = layerRow("Two");
  await act(() =>
    row?.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }))
  );
  expect(
    host
      .querySelector(`[data-page-layer="${two.id}"]`)
      ?.hasAttribute("data-hovered")
  ).toBe(true);
  await act(() =>
    row?.dispatchEvent(new PointerEvent("pointerout", { bubbles: true }))
  );
  expect(host.querySelector("[data-hovered]")).toBeNull();

  const move = host.querySelector('[aria-label="Move One"]');
  await act(() =>
    move?.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }))
  );
  expect(layerRow("One")?.hasAttribute("data-hovered")).toBe(true);
  expect(layerRow("One")?.querySelector("svg")).not.toBeNull();
});
