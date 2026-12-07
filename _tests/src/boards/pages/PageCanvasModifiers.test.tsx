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
const a = text("A");
const b = text("B");
const c = text("C");
const design: PageDesign = {
  boxes: {
    [a.id]: { height: 100, width: 100, x: 40, y: 40 },
    [b.id]: { height: 100, width: 100, x: 240, y: 40 },
    [c.id]: { height: 100, width: 100, x: 500, y: 40 },
  },
  concept: { ...createConcept(), elements: [a, b, c] },
  height: 600,
  kitId: kit.id,
  version: 1,
  width: 1000,
};

const scale = () =>
  (host.querySelector(".page-design__sheet")?.getBoundingClientRect().width ??
    design.width) / design.width;

/** Presses `target`, moves it by (dx, dy) page pixels, and lets go. */
const drag = async (
  target: Element | null,
  dx: number,
  dy: number,
  init: PointerEventInit = {},
  release = true
) => {
  vi.spyOn(HTMLElement.prototype, "setPointerCapture").mockImplementation(
    () => undefined
  );
  const s = scale();
  const send = (type: string, x: number, y: number) =>
    act(() =>
      target?.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
          clientX: x,
          clientY: y,
          pointerId: 1,
          pointerType: "pen",
          ...init,
        })
      )
    );
  await send("pointerdown", 300, 300);
  await send("pointermove", 300 + dx * s, 300 + dy * s);
  if (release) {
    await send("pointerup", 300 + dx * s, 300 + dy * s);
  }
};

it("drops a copy on ⌥-drag and leaves the original where it was", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await drag(
    host.querySelector(`[data-move-id="${a.id}"]`),
    0,
    300,
    { altKey: true },
    false
  );
  // While dragging, the original's place stays marked.
  expect(host.querySelector(".page-builder__source")).not.toBeNull();
  await act(() =>
    host
      .querySelector(`[data-move-id="${a.id}"]`)
      ?.dispatchEvent(
        new PointerEvent("pointerup", { bubbles: true, pointerId: 1 })
      )
  );
  const elements = latest?.concept.elements ?? [];
  expect(elements).toHaveLength(4);
  expect(latest?.boxes?.[a.id]).toEqual(design.boxes[a.id]);
  const copy = elements.find((el) => ![a.id, b.id, c.id].includes(el.id));
  expect(copy?.text).toBe("A");
  expect(latest?.boxes?.[copy?.id ?? ""]?.y).toBeCloseTo(340, -1);
});

it("drops a copy of every selected layer on ⌥-drag", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const press = (id: string, shiftKey: boolean) =>
    act(() =>
      host.querySelector(`[data-move-id="${id}"]`)?.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          pointerId: 1,
          shiftKey,
        })
      )
    );
  await press(a.id, false);
  await act(() =>
    host
      .querySelector(`[data-move-id="${a.id}"]`)
      ?.dispatchEvent(
        new PointerEvent("pointerup", { bubbles: true, pointerId: 1 })
      )
  );
  await press(b.id, true);
  expect(
    host.querySelectorAll(".page-builder__selection[data-also]")
  ).toHaveLength(2);
  await drag(host.querySelector(`[data-move-id="${a.id}"]`), 0, 300, {
    altKey: true,
    metaKey: true,
  });
  const elements = latest?.concept.elements ?? [];
  expect(elements).toHaveLength(5);
  expect(latest?.boxes?.[a.id]).toEqual(design.boxes[a.id]);
  expect(latest?.boxes?.[b.id]).toEqual(design.boxes[b.id]);
  const copies = elements.filter((el) => ![a.id, b.id, c.id].includes(el.id));
  expect(copies.map((el) => el.text).sort()).toEqual(["A", "B"]);
  for (const copy of copies) {
    const source = copy.text === "A" ? a : b;
    const box = latest?.boxes?.[copy.id];
    expect(box?.x).toBeCloseTo(design.boxes[source.id].x, 0);
    expect(box?.y).toBeCloseTo(340, -1);
  }
});

it("resizes about the middle with ⌥ held", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await act(() =>
    host.querySelector<HTMLElement>(`[data-move-id="${b.id}"]`)?.focus()
  );
  await drag(
    host.querySelector('[aria-label="Resize B from the right"]'),
    20,
    0,
    { altKey: true }
  );
  const box = latest?.boxes?.[b.id];
  // 20 out on the right and 20 out on the left.
  expect(box?.width).toBe(140);
  expect(box?.x).toBe(220);
});

it("draws the equal gap a move snaps to", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  // C at 497 is 3px off the 100px gap A and B already have.
  await drag(host.querySelector(`[data-move-id="${c.id}"]`), -57, 0, {}, false);
  const values = [
    ...host.querySelectorAll(
      ".page-builder__spacing .page-builder__measure-value"
    ),
  ].map((el) => el.textContent);
  expect(values.length).toBeGreaterThanOrEqual(2);
  expect(new Set(values)).toEqual(new Set(["100"]));
});
