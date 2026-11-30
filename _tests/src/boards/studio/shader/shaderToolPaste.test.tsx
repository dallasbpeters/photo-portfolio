import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import "../../../../../src/index.css";
import type { ShaderConfig } from "../../../../../src/boards/shaders/shaderConfig";

/**
 * Pasting a shader from shaders.com with a picture selected: the shader is
 * placed as pasted, without the picture put inside it.
 */

vi.mock("../../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => null,
  useBrandSwatches: () => null,
}));

const { ShaderTool } = await import(
  "../../../../../src/boards/studio/shader/ShaderTool"
);

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const type = (el: HTMLTextAreaElement, value: string) => {
  const set = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value"
  )?.set;
  set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
};

const button = (text: string) =>
  [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text)
  ) as HTMLButtonElement;

it("drops the selected picture when a shader is pasted", () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const placed: { input: string | null; stack: ShaderConfig }[] = [];
  act(() =>
    root?.render(
      <ShaderTool
        onAdd={() => undefined}
        onAddLive={(stack, input) => placed.push({ input, stack })}
        selectedImage="https://example.com/frame.png"
      />
    )
  );
  act(() => button("Paste a shader").click());
  act(() =>
    type(
      document.querySelector("textarea") as HTMLTextAreaElement,
      "<Shader><Glass><Swirl /></Glass></Shader>"
    )
  );
  act(() => button("Use this shader").click());
  act(() => button("Add to the board").click());

  expect(placed).toHaveLength(1);
  expect(placed[0]?.input).toBeNull();
  expect(placed[0]?.stack.layers[0]?.name).toBe("Glass");
});
