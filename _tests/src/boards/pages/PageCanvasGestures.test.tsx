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

it("lets go of a resize when the button comes up off the handle", async () => {
  await page.viewport(1440, 900);
  vi.spyOn(HTMLElement.prototype, "setPointerCapture").mockImplementation(
    () => undefined
  );
  await mount(design);
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move One" }).click()
  );
  const handle = () =>
    page
      .getByRole("button", { name: "Resize One from the bottom right" })
      .element();
  const sheet = host.querySelector<HTMLElement>(".page-design__sheet");
  const scale = (sheet?.getBoundingClientRect().width ?? 1000) / 1000;
  const fire = (target: EventTarget, type: string, init: PointerEventInit) =>
    act(() =>
      target.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerId: 1, ...init })
      )
    );

  // Released over the page, as when a shader under the handle took capture.
  await fire(handle(), "pointerdown", {
    button: 0,
    buttons: 1,
    clientX: 300,
    clientY: 300,
    pointerType: "mouse",
  });
  await fire(handle(), "pointermove", {
    buttons: 1,
    clientX: 300 + 30 * scale,
    clientY: 300,
    pointerType: "mouse",
  });
  await fire(document.body, "pointerup", { pointerType: "mouse" });
  expect(host.querySelector(".page-builder__size")).toBeNull();
  expect(latest?.boxes[one.id]?.width).toBe(230);

  // Later moves over the handle with nothing held change nothing.
  await fire(handle(), "pointermove", {
    buttons: 0,
    clientX: 500,
    clientY: 500,
    pointerType: "mouse",
  });
  expect(host.querySelector(".page-builder__size")).toBeNull();
  expect(latest?.boxes[one.id]?.width).toBe(230);

  // A move that arrives with the button already up ends the drag there.
  await fire(handle(), "pointerdown", {
    button: 0,
    buttons: 1,
    clientX: 300,
    clientY: 300,
    pointerType: "mouse",
  });
  await fire(handle(), "pointermove", {
    buttons: 0,
    clientX: 400,
    clientY: 300,
    pointerType: "mouse",
  });
  expect(host.querySelector(".page-builder__size")).toBeNull();
  expect(latest?.boxes[one.id]?.width).toBe(230);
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

it("selects several layers with shift or a marquee, then moves, copies and removes them together", async () => {
  await page.viewport(1440, 900);
  vi.spyOn(HTMLElement.prototype, "setPointerCapture").mockImplementation(
    () => undefined
  );
  await mount(design);
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move One" }).click()
  );
  await drag(
    page.getByRole("button", { exact: true, name: "Move Two" }).element(),
    0,
    0,
    {}
  );
  // A plain press selects Two alone; shift adds One back.
  const shift = (target: Element | null) =>
    act(() =>
      target?.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          pointerId: 1,
          shiftKey: true,
        })
      )
    );
  await shift(
    page.getByRole("button", { exact: true, name: "Move One" }).element()
  );
  expect(
    host.querySelectorAll(".page-builder__selection[data-also]")
  ).toHaveLength(2);

  // Dragging one drags both, by the same amount.
  await drag(
    page.getByRole("button", { exact: true, name: "Move One" }).element(),
    30,
    0,
    { metaKey: true }
  );
  expect(latest?.boxes[one.id]).toMatchObject({ x: 70, y: 40 });
  expect(latest?.boxes[two.id]).toMatchObject({ x: 430, y: 200 });

  // ⌘D copies both, and Delete removes the copies together.
  await userEvent.keyboard("{Meta>}d{/Meta}");
  expect(latest?.concept.elements).toHaveLength(4);
  await userEvent.keyboard("{Delete}");
  expect(latest?.concept.elements.map((el) => el.id)).toEqual([one.id, two.id]);

  // A marquee across the top left touches One only.
  const surface = host.querySelector(".page-builder__marquee-surface");
  const bounds = surface?.getBoundingClientRect();
  const scale = (bounds?.width ?? 1000) / 1000;
  const at = (x: number, y: number) => ({
    clientX: (bounds?.left ?? 0) + x * scale,
    clientY: (bounds?.top ?? 0) + y * scale,
  });
  const fire = (type: string, init: PointerEventInit) =>
    act(() =>
      surface?.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerId: 1, ...init })
      )
    );
  await fire("pointerdown", { button: 0, ...at(10, 10) });
  await fire("pointermove", at(100, 100));
  expect(host.querySelector(".page-builder__marquee")).toBeTruthy();
  await fire("pointerup", at(100, 100));
  expect(host.querySelectorAll(".page-builder__selection")).toHaveLength(1);
  await fire("pointerdown", { button: 0, ...at(10, 10) });
  await fire("pointermove", at(500, 250));
  await fire("pointerup", at(500, 250));
  expect(
    host.querySelectorAll(".page-builder__selection[data-also]")
  ).toHaveLength(2);

  // Shift-click in the layers list adds to the selection too.
  const layer = (name: string) =>
    [...host.querySelectorAll<HTMLButtonElement>(".page-builder__layer")].find(
      (row) => row.textContent?.endsWith(name)
    );
  await act(() => layer("One")?.click());
  await act(() =>
    layer("Two")?.dispatchEvent(
      new MouseEvent("click", { bubbles: true, shiftKey: true })
    )
  );
  expect(layer("One")?.getAttribute("aria-pressed")).toBe("true");
  expect(layer("Two")?.getAttribute("aria-pressed")).toBe("true");

  // ⌘A selects every layer.
  await userEvent.keyboard("{Meta>}a{/Meta}");
  expect(
    host.querySelectorAll(".page-builder__selection[data-also]")
  ).toHaveLength(2);
});

it("lays the page out for tablet and phone without touching desktop", async () => {
  await page.viewport(1440, 900);
  vi.spyOn(HTMLElement.prototype, "setPointerCapture").mockImplementation(
    () => undefined
  );
  await mount(design);
  await act(() =>
    page.getByRole("button", { exact: true, name: "Phone" }).click()
  );
  expect(host.querySelector(".page-builder__header")?.textContent).toContain(
    "390 × 600"
  );
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move One" }).click()
  );
  await drag(
    page.getByRole("button", { exact: true, name: "Move One" }).element(),
    10,
    10,
    { metaKey: true }
  );
  const placed = latest?.breakpoints?.phone?.boxes[one.id];
  expect(placed).toBeTruthy();
  expect(latest?.boxes[one.id]).toEqual(design.boxes[one.id]);

  // Hidden on the phone, still on desktop.
  await act(() => page.getByRole("button", { name: "Hide on phone" }).click());
  expect(latest?.breakpoints?.phone?.hidden).toEqual([one.id]);
  expect(host.querySelector('[aria-label="Hidden on phone"]')).toBeTruthy();
  expect(host.querySelector('[aria-label="Move One"]')).toBeNull();
  await act(() =>
    page.getByRole("button", { exact: true, name: "Desktop" }).click()
  );
  expect(host.querySelector('[aria-label="Move One"]')).toBeTruthy();
  expect(host.querySelector(".page-builder__header")?.textContent).toContain(
    "1000 × 600"
  );

  // The phone's own height.
  await act(() =>
    page.getByRole("button", { exact: true, name: "Phone" }).click()
  );
  await act(() =>
    host
      .querySelector(".page-builder__workspace")
      ?.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, button: 0 })
      )
  );
  const height = page.getByRole("spinbutton", {
    name: "Page height on phone",
  });
  await act(() => height.fill("900"));
  expect(latest?.breakpoints?.phone?.height).toBe(900);
  expect(latest?.height).toBe(600);
});

it("opens a right-click menu on a layer for paint order, hiding and delete", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const openMenu = (name: string) =>
    act(() =>
      page
        .getByRole("button", { exact: true, name: `Move ${name}` })
        .element()
        .dispatchEvent(
          new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 300,
            clientY: 300,
          })
        )
    );
  await openMenu("One");
  const item = (name: string) => page.getByRole("menuitem", { name });
  await act(() => item("Bring to front").click());
  expect(latest?.concept.elements.map((el) => el.text)).toEqual(["Two", "One"]);
  expect(document.querySelector('[aria-label="Layer actions"]')).toBeNull();

  await act(() =>
    page.getByRole("button", { exact: true, name: "Phone" }).click()
  );
  await openMenu("Two");
  await act(() => item("Hide on phone").click());
  expect(latest?.breakpoints?.phone?.hidden).toEqual([two.id]);

  await act(() =>
    page.getByRole("button", { exact: true, name: "Desktop" }).click()
  );
  await openMenu("Two");
  await act(() => item("Delete").click());
  expect(latest?.concept.elements.map((el) => el.text)).toEqual(["One"]);
});
