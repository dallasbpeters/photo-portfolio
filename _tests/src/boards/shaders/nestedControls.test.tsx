import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { ShaderControls } from "../../../../src/boards/shaders/ShaderControls";
import type { ShaderConfig } from "../../../../src/boards/shaders/shaderConfig";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const button = (host: HTMLElement, text: string) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent === text);

it("opens a plain chain nested, so a layer can go inside an effect, and switches to the list", async () => {
  let config: ShaderConfig = {
    imageFit: "cover",
    layers: [
      {
        children: [{ id: "m", name: "MeshGradient", props: {} }],
        id: "g",
        name: "Glass",
        props: {},
      },
    ],
  };
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const draw = () =>
    root.render(
      <ShaderControls
        config={config}
        nested
        onChange={(next) => {
          config = next;
          draw();
        }}
      />
    );
  await act(draw);
  expect(host.textContent).toContain("Applies to");
  // Add a second source inside the Glass effect.
  await act(() => button(host, "+ Source")?.click());
  const option = host.querySelector<HTMLButtonElement>(
    ".shader-picker__option"
  );
  const picked = option?.textContent;
  await act(() => option?.click());
  const inside = config.layers[0]?.children ?? [];
  expect(inside).toHaveLength(2);
  expect(inside[1]?.name).toBe(picked);

  // A stack that is no longer a chain stays the tree: no list to switch to.
  expect(button(host, "Show as a list")).toBeUndefined();
  await act(() => root.unmount());
  host.remove();
});

it("lets a plain chain switch between the list and the nesting", async () => {
  const config: ShaderConfig = {
    imageFit: "cover",
    layers: [
      {
        children: [{ id: "m", name: "MeshGradient", props: {} }],
        id: "g",
        name: "Glass",
        props: {},
      },
    ],
  };
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() =>
    root.render(<ShaderControls config={config} onChange={() => undefined} />)
  );
  expect(host.textContent).not.toContain("Applies to");
  await act(() => button(host, "Show nesting")?.click());
  expect(host.textContent).toContain("Applies to");
  await act(() => button(host, "Show as a list")?.click());
  expect(host.textContent).not.toContain("Applies to");
  await act(() => root.unmount());
  host.remove();
});
