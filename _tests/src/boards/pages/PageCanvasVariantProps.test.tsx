import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import {
  cleanPageDesign,
  type PageDesign,
} from "../../../../config/pageDesign.js";
import type { TextStyle } from "../../../../config/textStyle.js";
import {
  cleanup,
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

const label = {
  body: "Buy now",
  config: null,
  fontSize: 16,
  height: 40,
  imageUrl: null,
  kind: "text" as const,
  lid: "label",
  textStyle: { color: "#111111" } as TextStyle,
  thumbUrl: null,
  width: 160,
  x: 0,
  y: 0,
};
const cta = {
  ...createConceptElement("canvas"),
  canvasComponent: {
    height: 40,
    id: "cta",
    kitId: kit.id,
    layers: [label],
    name: "Cta",
    placement: {},
    props: [],
    updatedAt: "",
    width: 160,
  },
  id: "cta-layer",
  text: "Cta",
};
const design: PageDesign = {
  boxes: { "cta-layer": { height: 40, width: 160, x: 40, y: 40 } },
  concept: { ...createConcept(), elements: [cta] },
  height: 450,
  kitId: kit.id,
  version: 1,
  width: 720,
};

const labelOf = (variant: number) => {
  const root = cleanPageDesign(latest)?.concept.elements[0];
  return root?.group?.elements[variant]?.canvasComponent?.layers[0];
};

it("edits a canvas component's properties in its Hover variant only", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move Cta" }).click()
  );
  // Outside any variant, its text and colors are fields too.
  await expect
    .element(page.getByRole("textbox", { exact: true, name: "Text" }))
    .toBeVisible();
  await act(() =>
    page.getByRole("button", { name: "Add hover state" }).click()
  );
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Editing the Hover variant");
  await userEvent.fill(
    page.getByRole("textbox", { exact: true, name: "Text" }),
    "Buy it"
  );
  await userEvent.fill(
    page.getByRole("spinbutton", { exact: true, name: "Layer width" }),
    "96"
  );
  await act(() =>
    page.getByRole("combobox", { name: "Layer click switches to" }).click()
  );
  await act(() =>
    page.getByRole("option", { exact: true, name: "Default" }).click()
  );
  const group = cleanPageDesign(latest)?.concept.elements[0]?.group;
  expect(group?.triggers).toContainEqual({
    from: 1,
    on: "click",
    source: "label",
    to: 0,
  });
  expect(labelOf(1)?.width).toBe(96);
  expect(labelOf(0)?.width).toBe(160);
  // Colors use the app's picker, with the board's variables.
  await expect
    .element(page.getByRole("button", { exact: true, name: "Text color" }))
    .toBeVisible();
  expect(labelOf(1)).toMatchObject({ body: "Buy it" });
  // Default keeps what it had.
  expect(labelOf(0)).toMatchObject({
    body: "Buy now",
    textStyle: { color: "#111111" } as TextStyle,
  });
});
