import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { KitShader } from "../../../../../config/kitShaders.js";

/**
 * The brand's saved 3D pieces, listed in the 3D Studio to open again. Shader
 * stacks are not 3D pieces and stay out of the list.
 */

const shaders: KitShader[] = [
  { id: "s1", layers: [{ id: "a", name: "Plasma", props: {} }], name: "Glow" },
  {
    id: "p1",
    layers: [],
    model: { settings: {}, svg: "<svg/>" },
    name: "Icon in 3D",
  },
];

vi.mock("../../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => ({ kit: { resolvedDoc: { shaders } } }),
}));
vi.mock("../../../../../src/boards/brand/KitShaderPreview", () => ({
  KitShaderPreview: () => null,
}));

const { SavedPieces } = await import(
  "../../../../../src/boards/studio/svg3d/SavedPieces"
);

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

it("lists the saved 3D pieces, and opens one", () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const opened: string[] = [];
  act(() =>
    root?.render(
      <SavedPieces onOpen={(piece) => opened.push(piece.id)} opened={null} />
    )
  );
  const tiles = [...host.querySelectorAll("button")];
  expect(tiles.map((b) => b.textContent)).toEqual(["Icon in 3D"]);
  act(() => tiles[0]?.click());
  expect(opened).toEqual(["p1"]);
});
