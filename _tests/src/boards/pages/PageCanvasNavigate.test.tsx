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
  closed,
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

const layerRow = (name: string) =>
  [...host.querySelectorAll<HTMLElement>(".page-builder__layer")].find((row) =>
    row.textContent?.endsWith(name)
  );
/** The middle of an element on screen, as a pointer event's position. */
const centre = (selector: string) => {
  const rect = host.querySelector(selector)?.getBoundingClientRect();
  return rect
    ? {
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      }
    : {};
};
const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

it("renames a layer with a double-click, and Escape keeps the builder open", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await act(() =>
    layerRow("One")?.dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true })
    )
  );
  const field = host.querySelector<HTMLInputElement>(
    'input[aria-label="Layer name"]'
  );
  expect(field?.value).toBe("One");
  await act(async () => {
    await page.elementLocator(field as HTMLInputElement).fill("Hero title");
  });
  await act(() =>
    field?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "Enter" })
    )
  );
  const renamed = latest?.concept.elements.find((el) => el.id === one.id);
  expect(renamed?.layerName).toBe("Hero title");
  // The text on the page is untouched.
  expect(renamed?.text).toBe("One");
  expect(layerRow("Hero title")).toBeDefined();

  // Escape drops an edit without closing anything.
  await act(() =>
    layerRow("Hero title")?.dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true })
    )
  );
  const again = host.querySelector<HTMLInputElement>(
    'input[aria-label="Layer name"]'
  );
  await act(async () => {
    await page.elementLocator(again as HTMLInputElement).fill("Discarded");
  });
  await act(() =>
    again?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "Escape" })
    )
  );
  expect(host.querySelector('input[aria-label="Layer name"]')).toBeNull();
  expect(closed).not.toHaveBeenCalled();
  expect(
    latest?.concept.elements.find((el) => el.id === one.id)?.layerName
  ).toBe("Hero title");
  // The new name is the layer's name everywhere, not only in Layers.
  await act(() => layerRow("Hero title")?.click());
  expect(host.querySelector(".page-builder__selected")?.textContent).toContain(
    "Hero title"
  );
  expect(
    host.querySelector(`[data-move-id="${one.id}"]`)?.getAttribute("aria-label")
  ).toBe("Move Hero title");

  // A blank name goes back to the layer's text.
  await act(() =>
    layerRow("Hero title")?.dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true })
    )
  );
  const blank = host.querySelector<HTMLInputElement>(
    'input[aria-label="Layer name"]'
  );
  await act(async () => {
    await page.elementLocator(blank as HTMLInputElement).fill("");
  });
  await act(() => blank?.blur());
  expect(
    latest?.concept.elements.find((el) => el.id === one.id)
  ).not.toHaveProperty("layerName");
});

it("shows ⌥ distances from the selected layer to a hovered one", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await act(() => layerRow("One")?.click());
  await act(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { altKey: true, key: "Alt" })
    );
  });
  const values = () =>
    [...host.querySelectorAll(".page-builder__measure-value")].map(
      (el) => el.textContent
    );
  expect(values()).toEqual(["40", "760", "40", "460"]);
  await act(() =>
    host.querySelector(`[data-move-id="${two.id}"]`)?.dispatchEvent(
      new PointerEvent("pointerover", {
        altKey: true,
        bubbles: true,
        ...centre(`[data-move-id="${two.id}"]`),
      })
    )
  );
  expect(values()).toEqual(["160", "60"]);
  await act(() => {
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Alt" }));
  });
  expect(host.querySelector(".page-builder__measure")).toBeNull();
});

it("pans with Space held, without moving the layer under the pointer", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const builder = host.querySelector<HTMLElement>(".page-builder");
  const main = host.querySelector<HTMLElement>(".page-builder__main");
  await act(() =>
    builder?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "0", metaKey: true })
    )
  );
  await act(() =>
    builder?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "=", metaKey: true })
    )
  );
  expect(main && main.scrollWidth > main.clientWidth).toBe(true);
  vi.spyOn(HTMLElement.prototype, "setPointerCapture").mockImplementation(
    () => undefined
  );
  builder?.dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, code: "Space", key: " " })
  );
  expect(main?.hasAttribute("data-pan")).toBe(true);
  const target = host.querySelector(`[data-move-id="${one.id}"]`);
  const pointer = (type: string, clientX: number) =>
    act(() =>
      target?.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          button: 0,
          clientX,
          clientY: 300,
          pointerId: 1,
        })
      )
    );
  await pointer("pointerdown", 600);
  await pointer("pointermove", 500);
  await pointer("pointerup", 500);
  expect(main?.scrollLeft).toBe(100);
  expect(latest?.boxes?.[one.id]?.x ?? 40).toBe(40);
  // Nothing was picked up, selected or swept.
  expect(host.querySelector(".page-builder__selection")).toBeNull();
  expect(host.querySelector(".page-builder__marquee")).toBeNull();
  builder?.dispatchEvent(
    new KeyboardEvent("keyup", { bubbles: true, code: "Space", key: " " })
  );
  expect(main?.hasAttribute("data-pan")).toBe(false);
});

it("zooms on a pinch (a wheel with ctrlKey), once a frame", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const main = host.querySelector<HTMLElement>(".page-builder__main");
  const sheet = () =>
    host.querySelector(".page-design__sheet")?.getBoundingClientRect().width ??
    0;
  const before = sheet();
  const wheel = () =>
    main?.dispatchEvent(
      new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        clientX: 600,
        clientY: 400,
        ctrlKey: true,
        deltaY: -10,
      })
    );
  await act(async () => {
    wheel();
    wheel();
    await nextFrame();
  });
  expect(sheet() / before).toBeCloseTo(Math.exp(0.2), 2);
  expect(host.querySelector(".page-builder__zoom")?.textContent).not.toBe(
    "Fit"
  );
});

it("leaves Space to a focused button or a text field", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const main = host.querySelector<HTMLElement>(".page-builder__main");
  const row = layerRow("One") as HTMLElement;
  // The real pointer may be left over the canvas by an earlier spec file.
  await userEvent.hover(row);
  const space = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    code: "Space",
    key: " ",
  });
  row.dispatchEvent(space);
  expect(space.defaultPrevented).toBe(false);
  expect(main?.hasAttribute("data-pan")).toBe(false);

  await act(() =>
    row.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }))
  );
  const field = host.querySelector<HTMLInputElement>(
    'input[aria-label="Layer name"]'
  );
  const typed = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    code: "Space",
    key: " ",
  });
  field?.dispatchEvent(typed);
  expect(typed.defaultPrevented).toBe(false);
  expect(main?.hasAttribute("data-pan")).toBe(false);

  // A layer on the stage is a button too, but there Space is the pan.
  const onStage = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    code: "Space",
    key: " ",
  });
  host.querySelector(`[data-move-id="${two.id}"]`)?.dispatchEvent(onStage);
  expect(onStage.defaultPrevented).toBe(true);
  expect(main?.hasAttribute("data-pan")).toBe(true);
  host
    .querySelector(".page-builder")
    ?.dispatchEvent(
      new KeyboardEvent("keyup", { bubbles: true, code: "Space", key: " " })
    );

  // With the pointer over the canvas, Space pans even from a Layers row.
  await page.elementLocator(main as HTMLElement).hover();
  const overCanvas = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    code: "Space",
    key: " ",
  });
  // The renamed row was swapped for its field; point at another one.
  layerRow("Two")?.dispatchEvent(overCanvas);
  expect(overCanvas.defaultPrevented).toBe(true);
  expect(main?.hasAttribute("data-pan")).toBe(true);
  // The real pointer stays put between tests: take it off the canvas.
  await page.elementLocator(layerRow("Two") as HTMLElement).hover();
});

const pinch = (
  main: HTMLElement | null,
  init: WheelEventInit = { ctrlKey: true, deltaY: -10 }
) => {
  const event = new WheelEvent("wheel", {
    bubbles: true,
    cancelable: true,
    clientX: 600,
    clientY: 400,
    ...init,
  });
  main?.dispatchEvent(event);
  return event;
};

const zoomKey = (key: string) =>
  act(() =>
    host
      .querySelector(".page-builder")
      ?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key, metaKey: true })
      )
  );

it("keeps the page point under the pointer still through a pinch", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const main = host.querySelector<HTMLElement>(".page-builder__main");
  const sheet = () =>
    host
      .querySelector(".page-design__sheet")
      ?.getBoundingClientRect() as DOMRect;
  // Zoomed in far enough that the canvas scrolls both ways.
  await zoomKey("0");
  await zoomKey("=");
  await zoomKey("=");
  const before = sheet();
  const scale = before.width / design.width;
  const point = {
    x: (600 - before.left) / scale,
    y: (400 - before.top) / scale,
  };
  await act(async () => {
    pinch(main);
    await nextFrame();
  });
  const after = sheet();
  const now = after.width / design.width;
  expect(after.left + point.x * now).toBeCloseTo(600, 0);
  expect(after.top + point.y * now).toBeCloseTo(400, 0);

  // ⌘-scroll zooms too; a plain wheel is the browser's scroll.
  await act(async () => {
    pinch(main, { deltaY: -10, metaKey: true });
    await nextFrame();
  });
  expect(sheet().width).toBeGreaterThan(after.width);
  const zoomed = sheet().width;
  let plain: WheelEvent | undefined;
  await act(async () => {
    plain = pinch(main, { deltaY: -10 });
    await nextFrame();
  });
  expect(plain?.defaultPrevented).toBe(false);
  expect(sheet().width).toBe(zoomed);
});

it("measures to a layer nested in a group that isn't selected", async () => {
  await page.viewport(1440, 900);
  const first = { ...createConceptElement("text"), text: "First nested" };
  const second = { ...createConceptElement("text"), text: "Second nested" };
  const group = {
    ...createConceptElement("group"),
    group: { elements: [first, second] },
  };
  const other = { ...createConceptElement("text"), text: "Outside" };
  await mount({
    boxes: {
      [group.id]: { height: 200, width: 400, x: 100, y: 100 },
      [other.id]: { height: 80, width: 200, x: 600, y: 400 },
    },
    concept: { ...createConcept(), elements: [group, other] },
    height: 600,
    kitId: kit.id,
    version: 1,
    width: 1000,
  });
  await act(() => layerRow("Outside")?.click());
  await act(() =>
    host.querySelector(".page-builder__stage")?.dispatchEvent(
      new PointerEvent("pointermove", {
        altKey: true,
        bubbles: true,
        ...centre(`.page-design__sheet [data-concept-id="${second.id}"] > *`),
      })
    )
  );
  // The nested line, not its group: items in a column now stretch to the
  // group's width, so the line is told apart by its height (one line of
  // words, not the group's 200).
  const target = host.querySelector<HTMLElement>(
    ".page-builder__measure-target"
  );
  const height = Number.parseFloat(target?.style.height ?? "");
  expect(height).toBeGreaterThan(0);
  expect(height).toBeLessThan(200);
});

it("does not jump the scroll back after a pinch at the zoom limit", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const main = host.querySelector<HTMLElement>(".page-builder__main");
  // One frame's worth of pinching, far past 400%.
  await act(async () => {
    for (const _ of Array.from({ length: 40 })) {
      pinch(main, { ctrlKey: true, deltaY: -100 });
    }
    await nextFrame();
  });
  // At 400% already: this pinch changes nothing.
  await act(async () => {
    pinch(main);
    await nextFrame();
  });
  if (main) {
    main.scrollLeft = 900;
    main.scrollTop = 700;
  }
  await act(() => layerRow("Two")?.click());
  expect(main?.scrollLeft).toBe(900);
  expect(main?.scrollTop).toBe(700);
});

it("measures from a layer nested in a group", async () => {
  await page.viewport(1440, 900);
  const child = { ...createConceptElement("text"), text: "Nested copy" };
  const group = {
    ...createConceptElement("group"),
    group: { elements: [child] },
  };
  await mount({
    boxes: { [group.id]: { height: 200, width: 400, x: 100, y: 100 } },
    concept: { ...createConcept(), elements: [group] },
    height: 600,
    kitId: kit.id,
    version: 1,
    width: 1000,
  });
  await act(() => layerRow("Nested copy")?.click());
  expect(host.querySelector(".page-builder__measure")).toBeNull();
  await act(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { altKey: true, key: "Alt" })
    );
  });
  const values = [...host.querySelectorAll(".page-builder__measure-value")];
  // Read off where the nested layer is drawn; a side it is flush with
  // has no distance to show.
  expect(values.length).toBeGreaterThanOrEqual(2);
  for (const value of values) {
    expect(Number(value.textContent)).toBeGreaterThan(0);
  }

  // Pointing at the selection itself measures to the group around it.
  await act(() =>
    host.querySelector(".page-builder__stage")?.dispatchEvent(
      new PointerEvent("pointermove", {
        altKey: true,
        bubbles: true,
        // The marked node is display: contents; its drawn box is inside.
        ...centre(`.page-design__sheet [data-concept-id="${child.id}"] > *`),
      })
    )
  );
  const outline = host.querySelector<HTMLElement>(
    ".page-builder__measure-target"
  );
  expect(outline?.style.width).toBe("400px");
});
