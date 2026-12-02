import "../../../../../src/index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type {
  BrandComponent,
  Draft,
} from "../../../../../src/boards/components/model";

/**
 * Dallas's clouds, on a component's own screen, as Framer does variants:
 * add a state, name it Drift, move the cloud 400px right in it, and play
 * Start to Drift in a loop over eight seconds. Done saves the component as
 * drawn (the cloud where it started) with the state and transition.
 */

const CLOUDS = "0b9f3c1e-6b8a-4e3c-9f55-2c1d4e5f6a7b";
let saved: BrandComponent[] = [];
vi.mock("../../../../../src/boards/creative/components/componentsApi", () => ({
  componentsApi: {
    list: () => Promise.resolve(saved),
    remove: () => Promise.resolve(),
    save: (d: Draft & { id?: string }) => {
      const out: BrandComponent = {
        ...d,
        id: d.id ?? CLOUDS,
        kitId: "kit",
        updatedAt: "v2",
      };
      saved = [out];
      return Promise.resolve(out);
    },
  },
}));
vi.mock("../../../../../src/boards/brand/ActiveBrand", async (load) => ({
  ...(await load<
    typeof import("../../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({
    kit: { id: "kit", name: "RoleModel", resolvedDoc: null },
    kits: [],
    setKitId: () => undefined,
  }),
}));

const { ComponentEditorHost } = await import(
  "../../../../../src/boards/components/ComponentEditorHost"
);
const { openComponentEditor } = await import(
  "../../../../../src/boards/components/componentEditorEvents"
);
const { rememberComponents } = await import(
  "../../../../../src/boards/components/store"
);

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});
beforeAll(async () => {
  await page.viewport(1440, 900);
});

const clouds: BrandComponent = {
  height: 120,
  id: CLOUDS,
  kitId: "kit",
  layers: [
    {
      body: null,
      config: {
        fill: "#ffffff",
        stroke: "#000000",
        strokeWidth: 0,
        tool: "ellipse",
      },
      fontSize: null,
      height: 120,
      imageUrl: null,
      kind: "drawing",
      lid: "cloud",
      rotation: 0,
      textStyle: null,
      thumbUrl: null,
      width: 240,
      x: 0,
      y: 0,
    },
    {
      body: null,
      config: {
        fill: "#87ceeb",
        stroke: "#000000",
        strokeWidth: 0,
        tool: "rect",
      },
      fontSize: null,
      height: 120,
      imageUrl: null,
      kind: "drawing",
      lid: "sky",
      rotation: 0,
      textStyle: null,
      thumbUrl: null,
      width: 640,
      x: 0,
      y: 0,
    },
  ] as BrandComponent["layers"],
  name: "Clouds",
  placement: {},
  props: [],
  updatedAt: "v1",
  width: 640,
};

const settle = () =>
  act(async () => await new Promise((r) => setTimeout(r, 30)));
const screen = () => document.querySelector(".component-screen") as Element;
const button = (text: string) => {
  const found = [...screen().querySelectorAll("button")].find(
    (b) => (b.textContent ?? "").trim() === text
  );
  if (!found) {
    throw new Error(`no button ${text}`);
  }
  return found;
};
const type = (input: HTMLInputElement, value: string) => {
  const set = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set;
  act(() => {
    set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

it("adds a Drift state, moves the cloud in it, and loops to it", async () => {
  saved = [clouds];
  rememberComponents([clouds]);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<ComponentEditorHost />));
  act(() => openComponentEditor({ componentId: CLOUDS }));
  await settle();
  expect(screen()).not.toBeNull();
  expect(screen().textContent).toContain("Add a state");

  // A state, a copy of the component as drawn, shown on the artboard.
  act(() => button("State").click());
  await settle();
  const pressed = () =>
    [...screen().querySelectorAll(".motion-bar__state")].map((b) => [
      b.textContent,
      b.getAttribute("aria-pressed"),
    ]);
  expect(pressed()).toEqual([
    ["Start", "false"],
    ["State 2", "true"],
  ]);
  type(
    screen().querySelector('[aria-label="State name"]') as HTMLInputElement,
    "Drift"
  );

  // In Drift, the cloud moves 400px right across the sky.
  const cloudRow = [
    ...screen().querySelectorAll<HTMLElement>(".creative__layer-row"),
  ].find((r) => r.textContent?.includes("Ellipse"));
  act(() => cloudRow?.click());
  for (let i = 0; i < 40; i += 1) {
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          key: "ArrowRight",
          shiftKey: true,
        })
      );
    });
  }
  await settle();

  // Start shows it where it was; Drift where it went.
  const cloudX = () =>
    (
      screen().querySelector(
        '[data-layer-id] [data-kind="drawing"], .creative__layer'
      ) as HTMLElement | null
    )?.getBoundingClientRect().x ?? 0;
  const driftX = cloudX();
  act(() => button("Start").click());
  await settle();
  expect(driftX - cloudX()).toBeGreaterThan(0);
  act(() => button("Drift").click());
  await settle();

  // Played over 8 seconds, back and forth.
  type(
    screen().querySelector('[aria-label="Over (seconds)"]') as HTMLInputElement,
    "8"
  );
  act(() => button("Preview").click());
  await settle();
  const preview = screen().querySelector(
    ".motion-bar__preview .instance"
  ) as HTMLElement;
  expect(preview.dataset.motion).toBe("loop");
  expect(preview.querySelector("[data-moves]")).not.toBeNull();

  act(() => button("Done").click());
  await settle();
  const [done] = saved;
  // Saved as drawn: the cloud where it started.
  expect(done?.layers.find((l) => l.lid === "cloud")).toMatchObject({ x: 0 });
  expect(done?.placement.motion?.states.map((s) => s.name)).toEqual([
    "Start",
    "Drift",
  ]);
  expect(done?.placement.motion?.states[1]?.layers).toEqual({
    cloud: { dx: 400 },
  });
  expect(done?.placement.motion?.transitions[0]).toMatchObject({
    duration: 8000,
    easing: "easeInOut",
    trigger: "loop",
  });
});
