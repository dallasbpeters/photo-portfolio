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

/**
 * Several layers selected: one box round them all, with handles that size
 * every one together, each kept in its place inside the box.
 */

const text = (label: string) => ({
  ...createConceptElement("text"),
  text: label,
});
const one = text("One");
const two = text("Two");
const design: PageDesign = {
  boxes: {
    [one.id]: { height: 100, width: 200, x: 100, y: 100 },
    [two.id]: { height: 100, width: 200, x: 300, y: 200 },
  },
  concept: { ...createConcept(), elements: [one, two] },
  height: 800,
  kitId: kit.id,
  version: 1,
  width: 1000,
};

const press = (target: Element | null, init: PointerEventInit) =>
  act(() =>
    target?.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        button: 0,
        pointerId: 1,
        ...init,
      })
    )
  );

it("sizes a multi-selection from the box round it", async () => {
  await page.viewport(1440, 900);
  vi.spyOn(HTMLElement.prototype, "setPointerCapture").mockImplementation(
    () => undefined
  );
  await mount(design);
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move One" }).click()
  );
  await press(
    page.getByRole("button", { exact: true, name: "Move Two" }).element(),
    { shiftKey: true }
  );
  const box = host.querySelector(".page-builder__selection[data-group]");
  expect(box).not.toBeNull();
  // One box with eight handles; the layers' own handles are gone.
  expect(box?.querySelectorAll(".page-builder__resize")).toHaveLength(8);
  expect(host.querySelectorAll(".page-builder__resize")).toHaveLength(8);

  // The box spans 100,100 to 500,300. Drag its bottom-right corner out by
  // 200 by 100 page pixels, held free of snapping: it doubles... by half.
  const corner = box?.querySelector('[data-handle="se"]') ?? null;
  const sheet = host.querySelector<HTMLElement>(".page-design__sheet");
  const scale = (sheet?.getBoundingClientRect().width ?? 1000) / 1000;
  const fire = (type: string, init: PointerEventInit) =>
    act(() =>
      corner?.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerId: 1, ...init })
      )
    );
  await fire("pointerdown", { button: 0, clientX: 300, clientY: 300 });
  await fire("pointermove", {
    buttons: 1,
    clientX: 300 + 200 * scale,
    clientY: 300 + 100 * scale,
    metaKey: true,
  });
  await fire("pointerup", {});
  // 400×200 became 600×300: each layer 1.5× wide and tall, from 100,100.
  expect(latest?.boxes[one.id]).toMatchObject({
    height: 150,
    width: 300,
    x: 100,
    y: 100,
  });
  expect(latest?.boxes[two.id]).toMatchObject({
    height: 150,
    width: 300,
    x: 400,
    y: 250,
  });
});

it("sends a layer to the front and back with ⇧⌘] and ⇧⌘[", async () => {
  await mount(design);
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move One" }).click()
  );
  await userEvent.keyboard("{Shift>}{Meta>}]{/Meta}{/Shift}");
  expect(latest?.concept.elements.map((el) => el.id)).toEqual([two.id, one.id]);
  await userEvent.keyboard("{Shift>}{Meta>}[[{/Meta}{/Shift}");
  expect(latest?.concept.elements.map((el) => el.id)).toEqual([one.id, two.id]);
});
