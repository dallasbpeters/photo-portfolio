import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import type { BrandComponent } from "../../../../src/boards/components/model";
import { componentsApi } from "../../../../src/boards/creative/components/componentsApi";
import { withLiveMotion } from "../../../../src/boards/pages/liveComponentMotion";
import { PREVIEW_CHANNEL } from "../../../../src/boards/pages/PageBrowserPreview";
import {
  changed,
  cleanup,
  host,
  kit,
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
  // Changed in the kit since; the placed copy follows untouched geometry.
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

it("gives each placed copy its component's states and updated artwork", () => {
  const live = withLiveMotion(concept, [withStates]);
  const copy = live.elements[0]?.canvasComponent;
  expect(copy?.placement.motion?.transitions[0]?.trigger).toBe("loop");
  expect(copy?.layers[0]?.width).toBe(300);
  // Already current: the same concept back, so nothing is written.
  expect(withLiveMotion(live, [withStates])).toBe(live);
  expect(withLiveMotion(concept, [])).toBe(concept);
});

it("holds clouds at their initial state while editing and plays them in Preview", async () => {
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
  expect(host.querySelector(".instance")).toBeTruthy();
  expect(host.querySelector(".instance[data-motion]")).toBeNull();
  const preview = [...host.querySelectorAll("button")].find(
    (el) => el.textContent.trim() === "Preview"
  );
  if (!preview) {
    throw new Error("Missing preview");
  }
  await act(() => preview.click());
  await expect
    .poll(() => document.querySelector<HTMLElement>(".instance[data-motion]"))
    .not.toBeNull();
  const moving = document.querySelector<HTMLElement>(
    ".instance[data-motion='loop'] [data-moves]"
  );
  expect(moving?.style.getPropertyValue("--motion-to")).toContain("400px");
  expect(changed).not.toHaveBeenCalled();
});

it("opens the page in a new tab as it publishes, the clouds drifting", async () => {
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
  const id = host
    .querySelector<HTMLAnchorElement>('a[href*="page-preview.html"]')
    ?.hash.slice(1);
  expect(id).toBeTruthy();
  const channel = new BroadcastChannel(PREVIEW_CHANNEL);
  try {
    const response = new Promise<string>((resolve, reject) => {
      channel.onmessage = ({ data }) => {
        if (data.id !== id) {
          return;
        }
        if (data.type === "error") {
          reject(new Error(data.message));
        } else if (data.type === "page") {
          resolve(data.html);
        }
      };
    });
    channel.postMessage({ id, type: "ask" });
    const html = await response;
    expect(html).toContain('data-motion="loop"');
    expect(html).toContain("@keyframes instance-motion");
    expect(changed).not.toHaveBeenCalled();
  } finally {
    channel.close();
  }
});
