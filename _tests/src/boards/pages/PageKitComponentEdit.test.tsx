import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import {
  onOpenComponentEditor,
  setComponentScreenOpen,
} from "../../../../src/boards/components/componentEditorEvents";
import type { BrandComponent } from "../../../../src/boards/components/model";
import { componentsApi } from "../../../../src/boards/creative/components/componentsApi";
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

/** A brand kit component on a page opens for editing, as on the board. */

const badge = {
  body: null,
  config: { fill: "#00ff00", stroke: "#000000", strokeWidth: 0, tool: "rect" },
  fontSize: null,
  height: 80,
  imageUrl: null,
  kind: "drawing" as const,
  lid: "badge",
  rotation: 0,
  textStyle: null,
  thumbUrl: null,
  width: 80,
  x: 0,
  y: 0,
};
const component: BrandComponent = {
  height: 80,
  id: "badge",
  kitId: kit.id,
  layers: [badge] as BrandComponent["layers"],
  name: "Badge",
  placement: {},
  props: [],
  updatedAt: "1",
  width: 80,
};
const layer = {
  ...createConceptElement("canvas"),
  canvasComponent: { ...component, updatedAt: "" },
  id: "badge-layer",
  text: "Badge",
};
const design: PageDesign = {
  boxes: { [layer.id]: { height: 80, width: 80, x: 40, y: 40 } },
  concept: { ...createConcept(), elements: [layer] },
  height: 400,
  kitId: kit.id,
  version: 1,
  width: 800,
};

it("opens a kit component's screen on a double-click, the menu and the inspector", async () => {
  await page.viewport(1440, 900);
  vi.spyOn(componentsApi, "list").mockResolvedValue([component]);
  const opened: string[] = [];
  const stop = onOpenComponentEditor((r) => opened.push(r.componentId));
  await mount(design);
  await expect
    .poll(() => vi.mocked(componentsApi.list).mock.calls.length)
    .toBe(1);
  const move = host.querySelector(`[data-move-id="${layer.id}"]`);
  await act(() =>
    move?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }))
  );
  expect(opened).toEqual(["badge"]);
  await act(() =>
    page.getByRole("button", { name: "Edit component" }).first().click()
  );
  expect(opened).toEqual(["badge", "badge"]);
  await act(() =>
    move?.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        clientX: 200,
        clientY: 200,
      })
    )
  );
  await act(() =>
    page.getByRole("menuitem", { name: "Edit component" }).click()
  );
  expect(opened).toEqual(["badge", "badge", "badge"]);
  stop();
});

it("follows the component once its screen closes, keeping the page's values", async () => {
  await page.viewport(1440, 900);
  const list = vi.spyOn(componentsApi, "list").mockResolvedValue([component]);
  await mount({
    ...design,
    concept: {
      ...design.concept,
      elements: [{ ...layer, canvasValues: { "badge:fill": "#ff0000" } }],
    },
  });
  // The page's red is on its copy once the brand's list is in.
  await expect
    .poll(() => latest?.concept.elements[0]?.canvasComponent?.layers[0]?.config)
    .toMatchObject({ fill: "#ff0000" });
  // Saved on its screen: twice the size.
  list.mockResolvedValue([
    {
      ...component,
      layers: [{ ...badge, width: 160 }] as BrandComponent["layers"],
      updatedAt: "2",
      width: 160,
    },
  ]);
  act(() => setComponentScreenOpen(true));
  act(() => setComponentScreenOpen(false));
  await expect
    .poll(() => latest?.concept.elements[0]?.canvasComponent?.width)
    .toBe(160);
  expect(latest?.concept.elements[0]?.canvasComponent?.layers[0]).toMatchObject(
    { config: { fill: "#ff0000" }, width: 160 }
  );
});
