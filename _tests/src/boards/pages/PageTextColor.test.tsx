import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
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
  await cleanup();
});

const typeColor = (input: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

it("changes the text color of a layer that follows a kit style, and draws it", async () => {
  // The kit's Primary button lets a copy change only its text and tooltip.
  const button = {
    ...createConceptElement("button"),
    styleId: "primary",
    text: "Buy",
  };
  await mount({
    boxes: { [button.id]: { height: 48, width: 200, x: 20, y: 20 } },
    concept: { ...createConcept(), elements: [button] },
    height: 400,
    kitId: kit.id,
    version: 1,
    width: 600,
  });
  const layers = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.startsWith("Layers")
  );
  await act(() => layers?.click());
  const row = host.querySelector<HTMLElement>(`[data-layer-id="${button.id}"]`);
  await act(() => row?.click());
  const well = document.querySelector<HTMLButtonElement>(
    '[aria-label="button text color"]'
  );
  if (!well) {
    throw new Error("no text color field");
  }
  await act(() => well.click());
  const field = document.querySelector<HTMLInputElement>(
    '.color-well__picker [aria-label="OKLCH or hex"]'
  );
  if (!field) {
    throw new Error("no color picker");
  }
  await typeColor(field, "#ff0000");
  const saved = latest?.concept.elements[0];
  expect(saved?.color).toBe("#ff0000");
  expect(saved?.overrides).toContain("color");
  // Buttons ease their color; wait for it to settle.
  await vi.waitFor(
    () => {
      const words = [
        ...host.querySelectorAll<HTMLElement>(".page-design__sheet *"),
      ].find((n) => n.childElementCount === 0 && n.textContent === "Buy");
      expect(words && getComputedStyle(words).color).toBe("rgb(255, 0, 0)");
    },
    { interval: 50, timeout: 3000 }
  );
});
