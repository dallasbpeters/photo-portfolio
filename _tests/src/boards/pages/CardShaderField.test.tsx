import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { CardShaderField } from "../../../../src/boards/pages/CardShaderField";

let host: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  for (const el of document.querySelectorAll("[data-slot='dialog-content']")) {
    el.remove();
  }
  host = null;
  root = null;
});

const byText = (text: string) =>
  [...document.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === text
  );

it("opens the shader designer, and Done hands back the designed shader", async () => {
  const onChange = vi.fn();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<CardShaderField onChange={onChange} value={null} />));
  expect(host.textContent).toContain("None");
  act(() => byText("Add shader")?.click());
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  const dialog = document.querySelector("[data-slot='dialog-content']");
  expect(dialog?.textContent).toContain("Start from a source");
  expect(dialog?.textContent).toContain("Layers");
  act(() => byText("Plasma")?.click());
  act(() => byText("Done")?.click());
  expect(onChange).toHaveBeenCalledTimes(1);
  const [shader] = onChange.mock.calls[0] ?? [];
  expect(shader).toMatchObject({ imageFit: "cover", name: "Plasma" });
  expect(shader.layers[0].name).toBe("Plasma");
});

it("Cancel leaves the shader as it was", async () => {
  const onChange = vi.fn();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<CardShaderField onChange={onChange} value={null} />));
  act(() => byText("Add shader")?.click());
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  act(() => byText("Plasma")?.click());
  act(() => byText("Cancel")?.click());
  expect(onChange).not.toHaveBeenCalled();
});
