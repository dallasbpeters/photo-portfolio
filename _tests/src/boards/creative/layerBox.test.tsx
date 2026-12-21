import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { LayerBoxControls } from "../../../../src/boards/creative/LayerBoxControls";
import {
  expandLayerBoxes,
  innerSize,
  layerBoxCss,
  layerBoxOf,
  withLayerBox,
} from "../../../../src/boards/creative/layerBox";
import type { BoardItem } from "../../../../src/types";

const picture = {
  body: null,
  config: { box: { color: "#ff0000", padding: 6, width: 4 }, radius: 0 },
  height: 100,
  id: "p",
  imageUrl: "https://example.com/a.png",
  kind: "reference",
  width: 200,
  x: 10,
  y: 20,
  z: 1,
} as unknown as BoardItem;

it("reads a layer's border and padding, and none when both are 0", () => {
  expect(layerBoxOf(picture)).toEqual({
    color: "#ff0000",
    padding: 6,
    width: 4,
  });
  expect(layerBoxOf({ config: { box: { padding: 0, width: 0 } } })).toBeNull();
  expect(layerBoxOf({ config: null })).toBeNull();
  expect(
    layerBoxOf({ config: { box: { padding: -5, width: "x" } } })
  ).toBeNull();
});

it("draws the border and padding on screen, with the content inside", () => {
  expect(layerBoxCss(picture)).toMatchObject({
    border: "4px solid #ff0000",
    boxSizing: "border-box",
    padding: 6,
  });
  expect(innerSize(picture, 200, 100)).toEqual({ height: 80, width: 180 });
});

it("sets and removes the box, keeping the rest of the config", () => {
  expect(withLayerBox(picture, null).config).toEqual({ radius: 0 });
  expect(
    withLayerBox(picture, { color: "#000000", padding: 0, width: 0 }).config
  ).toEqual({ radius: 0 });
  expect(
    withLayerBox(
      { config: { radius: 3 } },
      { color: "#111111", padding: 2, width: 1 }
    ).config
  ).toEqual({ box: { color: "#111111", padding: 2, width: 1 }, radius: 3 });
});

it("exports a boxed layer as its border and the layer set inside it", () => {
  const [border, inner] = expandLayerBoxes([picture]);
  expect(border).toMatchObject({
    config: {
      fill: "#00000000",
      stroke: "#ff0000",
      strokeWidth: 4,
      tool: "rect",
    },
    height: 100,
    kind: "drawing",
    width: 200,
    x: 10,
    y: 20,
  });
  expect(inner).toMatchObject({
    height: 80,
    id: "p",
    width: 180,
    x: 20,
    y: 30,
  });
  expect(inner?.config).toEqual({ radius: 0 });
  const plain = { ...picture, config: null };
  expect(expandLayerBoxes([plain])).toEqual([plain]);
});

it("sets the border from the bar", () => {
  const onPatch = vi.fn();
  const host = document.createElement("div");
  document.body.append(host);
  act(() =>
    createRoot(host).render(
      <LayerBoxControls item={{ ...picture, config: null }} onPatch={onPatch} />
    )
  );
  const input = host.querySelector<HTMLInputElement>('[aria-label="Padding"]');
  act(() => {
    if (input) {
      const set = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value"
      )?.set;
      set?.call(input, "12");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  expect(onPatch).toHaveBeenCalledWith({
    config: { box: { color: "#000000", padding: 12, width: 0 } },
  });
});
