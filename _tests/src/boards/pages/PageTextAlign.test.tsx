import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import { lookOf } from "../../../../config/conceptStyle.js";
import {
  cleanup,
  host,
  kit,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

// A kit text style that lets a copy choose its alignment, and one that does not.
const alignKit = {
  ...kit,
  resolvedDoc: {
    ...kit.resolvedDoc,
    componentStyles: [
      ...kit.resolvedDoc.componentStyles,
      {
        id: "body",
        kind: "text" as const,
        look: lookOf(createConceptElement("text")),
        name: "Body",
        overridableProps: ["text" as const, "textAlign" as const],
      },
      {
        id: "locked",
        kind: "text" as const,
        look: lookOf(createConceptElement("text")),
        name: "Locked",
        overridableProps: ["text" as const],
      },
    ],
  },
};

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit: alignKit, kits: [alignKit] }),
}));

afterEach(async () => {
  await cleanup();
});

const openLayer = async (id: string) => {
  const layers = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.startsWith("Layers")
  );
  await act(() => layers?.click());
  const row = host.querySelector<HTMLElement>(`[data-layer-id="${id}"]`);
  await act(() => row?.click());
};

const words = (text: string) =>
  [...host.querySelectorAll<HTMLElement>(".page-design__sheet *")].find(
    (n) => n.childElementCount === 0 && n.textContent === text
  );

/** Picks Center for a layer, and checks it is saved and its words centred. */
const centre = async (id: string, text: string) => {
  await openLayer(id);
  // A layer with no kit style has Style's Text group (icon buttons); one
  // linked to a style keeps the menu its style allows.
  const own = host.querySelector<HTMLButtonElement>(
    'fieldset[aria-label="Text align"] button[aria-label="Center"]'
  );
  if (own) {
    await act(() => own.click());
  } else {
    await page.getByRole("combobox", { name: "Text align" }).click();
    await page.getByRole("option", { exact: true, name: "Center" }).click();
  }
  const saved = latest?.concept.elements.find((e) => e.id === id);
  expect(saved?.textAlign).toBe("center");
  const drawn = words(text);
  expect(drawn && getComputedStyle(drawn).textAlign).toBe("center");
  // The words themselves sit in the middle of the layer's box.
  const range = document.createRange();
  range.selectNodeContents(drawn as Node);
  const at = range.getBoundingClientRect();
  const sheet = host
    .querySelector(".page-design__sheet")
    ?.getBoundingClientRect();
  const scale = (sheet?.width ?? 600) / 600;
  const middle = (sheet?.left ?? 0) + (20 + 200) * scale;
  expect(Math.abs(at.left + at.width / 2 - middle)).toBeLessThan(4);
};

it("lines up a text layer's words, linked to a kit style or not", async () => {
  const free = { ...createConceptElement("text"), text: "Free" };
  const styled = {
    ...createConceptElement("text"),
    styleId: "body",
    text: "Styled",
  };
  const locked = {
    ...createConceptElement("text"),
    styleId: "locked",
    text: "Locked",
  };
  await mount({
    boxes: {
      [free.id]: { height: 40, width: 400, x: 20, y: 20 },
      [styled.id]: { height: 40, width: 400, x: 20, y: 80 },
      [locked.id]: { height: 40, width: 400, x: 20, y: 140 },
    },
    concept: { ...createConcept(), elements: [free, styled, locked] },
    height: 400,
    kitId: alignKit.id,
    version: 1,
    width: 600,
  });

  await centre(free.id, "Free");
  await centre(styled.id, "Styled");

  // Alignment is always a copy's own, even where its kit style lists it not.
  await centre(locked.id, "Locked");
});
