import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { InstanceLayers } from "../../../../src/boards/components/InstanceView";
import {
  MOTION_CSS,
  runInstanceMotion,
} from "../../../../src/boards/components/instanceMotion";
import {
  type BrandComponent,
  newInstance,
} from "../../../../src/boards/components/model";

/**
 * A component's transition drawn where it's placed: the moving layer carries
 * both poses, and the shared rules play between them (or, with reduced
 * motion asked for, show where it ends).
 */

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const clouds = (trigger: string): BrandComponent => ({
  height: 100,
  id: "0b9f3c1e-6b8a-4e3c-9f55-2c1d4e5f6a7b",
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
      height: 100,
      imageUrl: null,
      kind: "drawing",
      lid: "cloud",
      rotation: 0,
      textStyle: null,
      thumbUrl: null,
      width: 200,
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
      height: 100,
      imageUrl: null,
      kind: "drawing",
      lid: "sky",
      rotation: 0,
      textStyle: null,
      thumbUrl: null,
      width: 200,
      x: 0,
      y: 0,
    },
  ] as BrandComponent["layers"],
  name: "Clouds",
  placement: {
    motion: {
      states: [
        { id: "start", layers: {}, name: "Start" },
        {
          id: "drift",
          layers: { cloud: { dx: 400, opacity: 0.6 } },
          name: "Drift",
        },
      ],
      transitions: [
        {
          delay: 0,
          duration: 8000,
          easing: "easeInOut",
          from: "start",
          to: "drift",
          trigger: trigger as "loop",
        },
      ],
    },
  },
  props: [],
  updatedAt: "",
  width: 200,
});

const draw = (component: BrandComponent, scale = 1) => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const item = {
    ...newInstance(component, { x: 0, y: 0 }, []),
    height: component.height * scale,
    width: component.width * scale,
  };
  act(() => root?.render(<InstanceLayers component={component} item={item} />));
  return item;
};

it("loops the cloud 400px right and to 60%, over 8s, easing in and out", () => {
  draw(clouds("loop"), 0.5);
  const instance = host?.querySelector<HTMLElement>(".instance");
  expect(instance?.dataset.motion).toBe("loop");
  expect(instance?.style.getPropertyValue("--motion-duration")).toBe("8000ms");
  expect(instance?.style.getPropertyValue("--motion-ease")).toBe("ease-in-out");
  const moving = [
    ...(host?.querySelectorAll<HTMLElement>("[data-moves]") ?? []),
  ];
  // Only the cloud moves; the sky stays put.
  expect(moving).toHaveLength(1);
  const [cloud] = moving;
  // Drawn at half size, so it drifts 200 drawn pixels.
  expect(cloud.style.getPropertyValue("--motion-to")).toBe(
    "translate(200px, 0px) rotate(0deg) scale(1, 1)"
  );
  expect(cloud.style.getPropertyValue("--motion-to-opacity")).toBe("0.6");
  expect(cloud.style.getPropertyValue("--motion-from-opacity")).toBe("1");
  expect(cloud.closest(".instance")).toBe(instance);
  // It's playing: the shared rules are on the page and animate it.
  expect(document.getElementById("instance-motion-css")).not.toBeNull();
  expect(getComputedStyle(cloud).animationName).toBe("instance-motion");
  expect(getComputedStyle(cloud).animationIterationCount).toBe("infinite");
  expect(getComputedStyle(cloud).animationDirection).toBe("alternate");
});

it("shows the end state, unmoving, when reduced motion is asked for", () => {
  expect(MOTION_CSS).toContain("@media (prefers-reduced-motion: reduce)");
  const reduced = MOTION_CSS.slice(MOTION_CSS.indexOf("prefers-reduced"));
  expect(reduced).toContain("animation:none");
  expect(reduced).toContain("transform: var(--motion-to)");
});

it("plays on click, toggling back on the next", () => {
  draw(clouds("click"));
  const instance = host?.querySelector<HTMLElement>(".instance");
  expect(instance?.dataset.motion).toBe("click");
  instance?.click();
  expect(instance?.hasAttribute("data-motion-on")).toBe(true);
  // Set up once, however often the page asks; and it runs as a published
  // page's script, from its own source.
  runInstanceMotion(document, window);
  new Function(`(${runInstanceMotion.toString()})(document,window);`)();
  instance?.click();
  expect(instance?.hasAttribute("data-motion-on")).toBe(false);
});

it("draws as before without states", () => {
  const plain = { ...clouds("loop"), placement: {} };
  draw(plain);
  expect(host?.querySelector(".instance")?.hasAttribute("data-motion")).toBe(
    false
  );
  expect(host?.querySelector("[data-moves]")).toBeNull();
});
