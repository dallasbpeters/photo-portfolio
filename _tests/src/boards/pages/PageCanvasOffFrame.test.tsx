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

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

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

/** A layer leaves the page as it leaves a frame in Framer: no clamp. */

it("drags a layer off the left edge and past the bottom", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await drag(host.querySelector(`[data-move-id="${a.id}"]`), -120, 600);
  const box = latest?.boxes?.[a.id];
  expect(box?.x).toBeCloseTo(-80, -1);
  expect(box?.y).toBeCloseTo(640, -1);
});

it("nudges a layer off the top with the arrow keys", async () => {
  await page.viewport(1440, 900);
  await mount({
    ...design,
    boxes: {
      ...design.boxes,
      [a.id]: { height: 100, width: 100, x: 40, y: 4 },
    },
  });
  const move = host.querySelector<HTMLElement>(`[data-move-id="${a.id}"]`);
  move?.focus();
  await act(() =>
    move?.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        key: "ArrowUp",
        shiftKey: true,
      })
    )
  );
  expect(latest?.boxes?.[a.id]?.y).toBe(-6);
});

it("shows a layer hanging off the page on the canvas, still in reach", async () => {
  await page.viewport(1440, 900);
  await mount({
    ...design,
    boxes: {
      ...design.boxes,
      [a.id]: { height: 100, width: 100, x: 960, y: -40 },
    },
  });
  const sheet = host.querySelector(".page-design__sheet");
  const move = host.querySelector(`[data-move-id="${a.id}"]`);
  const s = scale();
  const sheetBox = sheet?.getBoundingClientRect();
  const moveBox = move?.getBoundingClientRect();
  expect(getComputedStyle(sheet as Element).overflow).toBe("visible");
  // Its handle sits where its box says: past the right edge and the top.
  expect((moveBox?.left ?? 0) - (sheetBox?.left ?? 0)).toBeCloseTo(960 * s, 0);
  expect((moveBox?.top ?? 0) - (sheetBox?.top ?? 0)).toBeCloseTo(-40 * s, 0);
  expect(moveBox?.height).toBeCloseTo(100 * s, 0);
  // The layers below keep their place.
  const other = host
    .querySelector(`[data-move-id="${b.id}"]`)
    ?.getBoundingClientRect();
  expect((other?.top ?? 0) - (sheetBox?.top ?? 0)).toBeCloseTo(40 * s, 0);
});
