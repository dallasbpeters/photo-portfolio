import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import type { BrandComponent } from "../../../../src/boards/components/model";
import { componentsApi } from "../../../../src/boards/creative/components/componentsApi";
import { withLiveComponents } from "../../../../src/boards/pages/liveComponents";
import { PREVIEW_CHANNEL } from "../../../../src/boards/pages/PageBrowserPreview";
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

let mounted = false;
afterEach(() => {
  if (mounted) {
    cleanup();
    mounted = false;
  }
  vi.restoreAllMocks();
});

/**
 * Clouds placed on a page before their states were added: the page keeps a
 * copy of the component, so it takes the states from the kit when it opens,
 * and the cloud drifts on the page as it does on the board.
 */

const cloud = {
  body: null,
  config: {
    fill: "#ffffff",
    stroke: "#000000",
    strokeWidth: 0,
    tool: "ellipse",
  },
  fontSize: null,
  height: 100,
  imageUrl: null,
  kind: "drawing" as const,
  lid: "cloud",
  rotation: 0,
  textStyle: null,
  thumbUrl: null,
  width: 200,
  x: 0,
  y: 0,
};
const placed: BrandComponent = {
  height: 100,
  id: "clouds",
  kitId: kit.id,
  layers: [cloud] as BrandComponent["layers"],
  name: "Clouds",
  placement: {},
  props: [],
  updatedAt: "",
  width: 640,
};
const withStates: BrandComponent = {
  ...placed,
  // Changed in the kit since; the page's own layers stay as they are.
  layers: [{ ...cloud, width: 300 }] as BrandComponent["layers"],
  placement: {
    motion: {
      states: [
        { id: "start", layers: {}, name: "Start" },
        { id: "drift", layers: { cloud: { dx: 400 } }, name: "Drift" },
      ],
      transitions: [
        {
          delay: 0,
          duration: 8000,
          easing: "easeInOut",
          from: "start",
          to: "drift",
          trigger: "loop",
        },
      ],
    },
  },
};
const element = {
  ...createConceptElement("canvas"),
  canvasComponent: placed,
  id: "clouds-layer",
  text: "Clouds",
};
const concept = { ...createConcept(), elements: [element] };

it("gives each placed copy its component's states and layers", () => {
  const live = withLiveComponents(concept, [withStates]);
  const copy = live.elements[0]?.canvasComponent;
  expect(copy?.placement.motion?.transitions[0]?.trigger).toBe("loop");
  // Edited on the board since: the page's copy follows.
  expect(copy?.layers[0]?.width).toBe(300);
  // Already current: the same concept back, so nothing is written.
  expect(withLiveComponents(live, [withStates])).toBe(live);
  expect(withLiveComponents(concept, [])).toBe(concept);
});

it("keeps what the page set on its copy when the component changes", () => {
  const painted = {
    ...element,
    canvasComponent: {
      ...placed,
      layers: [
        { ...cloud, config: { ...cloud.config, fill: "#ff0000" } },
      ] as BrandComponent["layers"],
    },
  };
  // Placed before values were kept apart: the red is worked out once.
  const live = withLiveComponents({ ...concept, elements: [painted] }, [
    withStates,
  ]);
  const [copy] = live.elements;
  expect(copy?.canvasValues).toEqual({ "cloud:fill": "#ff0000" });
  expect(copy?.canvasComponent?.layers[0]?.config).toMatchObject({
    fill: "#ff0000",
  });
  expect(copy?.canvasComponent?.layers[0]?.width).toBe(300);
  // The board makes it a square next: the page's red stays on it.
  const square = {
    ...withStates,
    layers: [
      { ...cloud, config: { ...cloud.config, tool: "rect" }, width: 120 },
    ] as BrandComponent["layers"],
  };
  const [again] = withLiveComponents(live, [square]).elements;
  expect(again?.canvasComponent?.layers[0]).toMatchObject({
    config: { fill: "#ff0000", tool: "rect" },
    width: 120,
  });
});

it("plays clouds placed before their states were added", async () => {
  await page.viewport(1440, 900);
  vi.spyOn(componentsApi, "list").mockResolvedValue([withStates]);
  const design: PageDesign = {
    boxes: { "clouds-layer": { height: 100, width: 640, x: 0, y: 0 } },
    concept,
    height: 450,
    kitId: kit.id,
    version: 1,
    width: 720,
  };
  await mount(design);
  mounted = true;
  await expect
    .poll(() => latest?.concept.elements[0]?.canvasComponent?.placement.motion)
    .toBeTruthy();
  await expect
    .poll(() => document.querySelector<HTMLElement>(".instance[data-motion]"))
    .not.toBeNull();
  const moving = document.querySelector<HTMLElement>(
    ".instance[data-motion='loop'] [data-moves]"
  );
  expect(moving && getComputedStyle(moving).animationName).toBe(
    "instance-motion"
  );
});

it("opens the page in a new tab as it publishes, the clouds drifting", async () => {
  await page.viewport(1440, 900);
  vi.spyOn(componentsApi, "list").mockResolvedValue([withStates]);
  await mount({
    boxes: { "clouds-layer": { height: 100, width: 640, x: 0, y: 0 } },
    concept: { ...createConcept(), elements: [element] },
    height: 450,
    kitId: kit.id,
    version: 1,
    width: 720,
  });
  mounted = true;
  await expect
    .poll(() => latest?.concept.elements[0]?.canvasComponent?.placement.motion)
    .toBeTruthy();
  // The tab asks the builder for the page (PageBrowserPreview).
  const href =
    page
      .getByRole("link", { name: "Open in browser" })
      .element()
      .getAttribute("href") ?? "";
  const [, id] = href.split("#");
  const tab = new BroadcastChannel(PREVIEW_CHANNEL);
  const html = await new Promise<string>((resolve) => {
    tab.onmessage = (event) => {
      if (event.data.id === id && event.data.type === "page") {
        resolve(event.data.html);
      }
    };
    tab.postMessage({ id, type: "ask" });
  });
  tab.close();
  expect(html).toContain('data-motion="loop"');
  expect(html).toContain("@keyframes instance-motion");
});
