import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import type { ShaderConfig } from "../../../../../src/boards/shaders/shaderConfig";
import { PasteShader } from "../../../../../src/boards/studio/shader/PasteShader";

const type = (el: HTMLTextAreaElement, value: string) => {
  const set = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value"
  )?.set;
  set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
};

const button = (host: HTMLElement, text: string) =>
  [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text)
  ) as HTMLButtonElement;

it("loads a shader pasted from shaders.com, and says what is wrong", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  let loaded: ShaderConfig | null = null;
  act(() =>
    root.render(
      <PasteShader
        onLoad={(config) => {
          loaded = config;
        }}
      />
    )
  );
  act(() => button(host, "Paste a shader").click());
  const box = host.querySelector("textarea") as HTMLTextAreaElement;

  act(() => type(box, "<Shader><Nope /></Shader>"));
  act(() => button(host, "Use this shader").click());
  expect(host.querySelector("[role=alert]")?.textContent).toContain("Nope");
  expect(loaded).toBeNull();

  act(() => type(box, "<Shader><Plasma speed={2} /></Shader>"));
  act(() => button(host, "Use this shader").click());
  expect(loaded).toMatchObject({
    layers: [{ name: "Plasma", props: { speed: 2 } }],
  });
  // Closed again once used.
  expect(host.querySelector("textarea")).toBeNull();
  act(() => root.unmount());
  host.remove();
});
