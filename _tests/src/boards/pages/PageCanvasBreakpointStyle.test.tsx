import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import { setBuilderMode } from "../../../../src/boards/pages/builderMode";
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

afterEach(async () => {
  setBuilderMode("design");
  await cleanup();
});

const heading = { ...createConceptElement("text"), fontSize: 48, text: "Hi" };
const one = { ...createConceptElement("button"), text: "One" };
const two = { ...createConceptElement("button"), text: "Two" };
const stack = {
  ...createConceptElement("group"),
  group: { elements: [one, two] },
};
const design: PageDesign = {
  boxes: {
    [heading.id]: { height: 120, width: 600, x: 40, y: 40 },
    [stack.id]: { height: 80, width: 600, x: 40, y: 200 },
  },
  concept: { ...createConcept(), elements: [heading, stack] },
  height: 600,
  kitId: kit.id,
  version: 1,
  width: 1000,
};

const widths = page.getByRole("navigation", { name: "Breakpoints" });
const pick = (id: string) =>
  userEvent.click(
    host.querySelector<HTMLElement>(`[data-move-id="${id}"]`) as HTMLElement
  );
const drawnSize = () =>
  host.querySelector<HTMLElement>(
    `.page-design__sheet [data-page-layer="${heading.id}"] div`
  )?.style.fontSize;

it("sets a heading's type size for phone alone, then matches desktop again", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await userEvent.click(widths.getByRole("button", { name: "Phone" }));
  await pick(heading.id);
  const size = page.getByRole("spinbutton", {
    exact: true,
    name: "Font size",
  });
  await expect.element(size).toHaveValue(48);
  await userEvent.fill(size, "28");
  // Phone draws its own size; desktop keeps 48.
  expect(latest?.concept.elements[0]?.fontSize).toBe(48);
  expect(latest?.breakpoints?.phone?.styles?.[heading.id]).toEqual({
    fontSize: 28,
  });
  expect(drawnSize()).toBe("28px");
  await expect
    .element(page.getByText("Set for phone: type size."))
    .toBeVisible();
  // Words, links and what reads the CMS are Content mode's.
  await act(() => setBuilderMode("content"));
  // Words typed at phone change every width.
  const words = page.getByRole("textbox", { name: "Text content" });
  await userEvent.fill(words, "Hello");
  expect(latest?.concept.elements[0]?.text).toBe("Hello");
  await act(() => setBuilderMode("design"));

  await userEvent.click(widths.getByRole("button", { name: "Desktop" }));
  expect(drawnSize()).toBe("48px");

  await userEvent.click(widths.getByRole("button", { name: "Phone" }));
  await act(() => page.getByRole("button", { name: "Match desktop" }).click());
  expect(latest?.breakpoints?.phone?.styles?.[heading.id]).toBeUndefined();
  expect(drawnSize()).toBe("48px");
});

it("sets a stack's direction in Style, and stacks it differently on phone", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await pick(stack.id);
  // Style's Layout comes after the layer's position and size.
  const inspector = host.querySelector(".page-builder__inspector");
  const order = [
    ...(inspector?.querySelectorAll(
      ".page-builder__section > summary, .style-panel__group > summary"
    ) ?? []),
  ].map((title) => title.textContent?.trim());
  expect(order.indexOf("Layout")).toBeGreaterThan(
    order.indexOf("Position and size")
  );
  // A group with a gap is a stack, its direction set here.
  await userEvent.click(
    page.getByRole("button", { exact: true, name: "Stack" })
  );
  // The group's own fields don't repeat the stack controls or its layers.
  expect(
    page.getByRole("combobox", { name: "Group layout" }).query()
  ).toBeNull();
  await userEvent.click(page.getByRole("button", { name: "Across" }));
  expect(latest?.concept.elements[1]?.group?.layout).toBe("row");
  const items = () =>
    host.querySelector<HTMLElement>(
      `.page-design__sheet [data-page-layer="${stack.id}"] .concept-slot__items`
    )?.dataset.direction;
  expect(items()).toBe("row");

  await userEvent.click(widths.getByRole("button", { name: "Phone" }));
  await pick(stack.id);
  await expect
    .element(page.getByRole("button", { name: "Across" }))
    .toHaveAttribute("aria-pressed", "true");
  await userEvent.click(page.getByRole("button", { name: "Down" }));
  expect(items()).toBe("column");
  expect(latest?.concept.elements[1]?.group?.layout).toBe("row");
  expect(latest?.breakpoints?.phone?.styles?.[stack.id]).toEqual({
    stack: { layout: "column" },
  });
  // Its layers stay shared: none was copied into the phone's own.
  expect(latest?.concept.elements[1]?.group?.elements).toHaveLength(2);
});

it("sizes a layer in a stack for phone alone, with no Hide for a nested layer", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await userEvent.click(widths.getByRole("button", { name: "Phone" }));
  const words = host.querySelector(
    `.page-design__sheet [data-concept-id="${two.id}"] > *`
  );
  const at = words?.getBoundingClientRect();
  const doubleClick = () =>
    act(() =>
      host.querySelector(`[data-move-id="${stack.id}"]`)?.dispatchEvent(
        new MouseEvent("dblclick", {
          bubbles: true,
          clientX: (at?.left ?? 0) + 4,
          clientY: (at?.top ?? 0) + 4,
        })
      )
    );
  await doubleClick();
  const fill = [
    ...document.querySelectorAll<HTMLButtonElement>(
      'fieldset[aria-label="Width"] button'
    ),
  ].find((button) => button.textContent === "Fill");
  await act(() => fill?.click());
  expect(
    latest?.breakpoints?.phone?.styles?.[two.id]?.layoutItem
  ).toMatchObject({ width: { mode: "fill" } });
  expect(latest?.concept.elements[1]?.group?.elements[1]?.layoutItem).toBe(
    undefined
  );
  await expect
    .element(page.getByText("Set for phone: width and height."))
    .toBeVisible();
  expect(
    page.getByRole("button", { name: "Hide on phone" }).query()
  ).toBeNull();
});
