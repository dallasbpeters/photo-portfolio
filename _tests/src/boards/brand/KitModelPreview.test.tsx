import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { KitModel } from "../../../../config/kitShaders.js";

/**
 * A kit's 3D piece draws the picture it was made over. The stage is stood
 * in: the headless browser has no WebGL to draw it with.
 */

const calls = vi.hoisted(() => ({ backdrops: [] as (string | null)[] }));

vi.mock("../../../../src/boards/studio/svg3d/svgScene", () => ({
  Svg3dStage: class {
    spinY = 0;
    apply() {
      // Nothing to draw with here.
    }
    dispose() {
      // Nothing to free.
    }
    render() {
      // Nothing to draw with here.
    }
    resize() {
      // The canvas is sized by CSS.
    }
    setBackdrop(url: string | null) {
      calls.backdrops.push(url);
    }
    setShape() {
      // No mesh is built here.
    }
  },
}));

const { default: KitModelPreview } = await import(
  "../../../../src/boards/brand/KitModelPreview"
);

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  calls.backdrops = [];
});

const show = (settings: Record<string, unknown>) => {
  host = document.createElement("div");
  host.style.cssText = "width:200px;height:200px";
  document.body.append(host);
  root = createRoot(host);
  const model: KitModel = { settings, svg: "<svg/>" };
  act(() => root?.render(<KitModelPreview model={model} />));
};

const PICTURE = "https://example.com/backdrop.png";

it("loads the picture behind the piece", async () => {
  show({ background: "picture", bgImage: PICTURE });
  await vi.waitFor(() => expect(calls.backdrops).toEqual([PICTURE]), {
    timeout: 5000,
  });
});

it("loads no picture when the background is a color", async () => {
  show({ background: "color", bgImage: PICTURE });
  await new Promise((r) => setTimeout(r, 200));
  expect(calls.backdrops).toEqual([]);
});
