import "../../../../../src/index.css";
import "../../../../../src/boards/studio/Studio.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import {
  backdropFrame,
  backdropTool,
} from "../../../../../src/boards/studio/generators/backdrop";
import { paintBackdrop } from "../../../../../src/boards/studio/generators/backdropGl";
import { LookTiles } from "../../../../../src/boards/studio/LookTiles";
import { StudioControls } from "../../../../../src/boards/studio/StudioControls";
import type { StudioValues } from "../../../../../src/boards/studio/types";

const PALETTE = ["#0d0221", "#2a1458", "#ff2e63", "#ff7a2f", "#ffe600"];
const ctx = { height: 200, image: null, palette: PALETTE, width: 200 };

/** The canvas's pixels, read through a 2D copy. */
const pixelsOf = (v: StudioValues): Uint8ClampedArray => {
  const out = document.createElement("canvas");
  out.width = 64;
  out.height = 64;
  const g = out.getContext("2d") as CanvasRenderingContext2D;
  backdropTool.draw?.(g, v, { ...ctx, height: 64, width: 64 });
  return g.getImageData(0, 0, 64, 64).data;
};
const differ = (a: Uint8ClampedArray, b: Uint8ClampedArray) =>
  a.some((x, i) => Math.abs(x - (b[i] ?? 0)) > 8);

it("compiles and draws on the GPU", () => {
  expect(paintBackdrop(backdropFrame({}, PALETTE), 32, 32)).not.toBeNull();
});

it("draws each shape differently", () => {
  const shapes = ["linear", "radial", "conic", "mesh", "field", "twin"];
  const drawn = shapes.map((shape) => pixelsOf({ grain: false, shape }));
  for (let i = 1; i < drawn.length; i += 1) {
    expect(
      differ(drawn[0] as Uint8ClampedArray, drawn[i] as Uint8ClampedArray)
    ).toBe(true);
  }
});

it("changes the picture with each pass switched on", () => {
  const plain = pixelsOf({ grain: false });
  const passes: StudioValues[] = [
    { pixelate: true },
    { dither: true },
    { halftone: true },
    { ascii: true },
    { grain: true, grainAmount: 0.5 },
    { aberration: 1 },
    { softness: 1 },
  ];
  for (const pass of passes) {
    expect(differ(plain, pixelsOf({ grain: false, ...pass }))).toBe(true);
  }
});

it("writes the picture into the file", () => {
  expect(backdropTool.render({}, ctx)).toContain("<image");
});

it("lays the panel out in sections, with look tiles", () => {
  const host = document.createElement("div");
  host.style.cssText =
    "width:360px;padding:16px;background:var(--color-board-panel);color:var(--color-board-ink)";
  host.className = "studio";
  document.body.append(host);
  const root = createRoot(host);
  const values: StudioValues = { dither: true };
  act(() =>
    root.render(
      <>
        <LookTiles
          ctx={ctx}
          defaults={{}}
          onLoad={() => undefined}
          tool={backdropTool}
          values={values}
        />
        <StudioControls
          image={null}
          onChange={() => undefined}
          onImage={() => undefined}
          palette={PALETTE}
          params={backdropTool.params}
          sections={backdropTool.sections}
          values={values}
        />
      </>
    )
  );
  const folds = host.querySelectorAll(".studio-section");
  expect(folds).toHaveLength(7);
  for (const f of folds) {
    (f as HTMLDetailsElement).open = true;
  }
  expect(host.querySelectorAll(".studio-looks__tile")).toHaveLength(15);
  expect(host.querySelectorAll(".studio__switch").length).toBeGreaterThan(4);
  act(() => root.unmount());
  host.remove();
});
