import "../../../../src/index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { ShaderView } from "../../../../src/boards/shaders/ShaderViewLive";
import {
  isEffect,
  newShaderConfig,
  shaderMeta,
} from "../../../../src/boards/shaders/shaderConfig";

/** The shaders the library added in 4.0 are in the picker and draw. */

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

it.each(["Satin", "Sparkle"])("offers and draws %s", async (name) => {
  expect(shaderMeta(name)).not.toBeNull();
  host = document.createElement("div");
  host.style.cssText = "position:relative;width:200px;height:200px";
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<ShaderView config={newShaderConfig(name)} />));
  await act(() => new Promise((r) => setTimeout(r, 500)));
  expect(host.querySelector("canvas")).not.toBeNull();
  expect(typeof isEffect(name)).toBe("boolean");
});
