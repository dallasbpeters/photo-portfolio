import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { Control } from "../../../../src/boards/shaders/Control";
import { shaderMeta } from "../../../../src/boards/shaders/shaderConfig";

let host: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  host = null;
  root = null;
});

it("lets ImageTexture's picture be set, rather than showing it read-only", () => {
  const url = shaderMeta("ImageTexture")?.props.find((p) => p.key === "url");
  if (!url) {
    throw new Error("ImageTexture has no url prop");
  }
  expect(url.control).toBe("image-upload");
  let value: unknown = "https://x.test/old.jpg";
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const draw = () =>
    act(() =>
      root?.render(
        <Control
          onChange={(next) => {
            value = next;
          }}
          prop={url}
          value={value}
        />
      )
    );
  draw();
  expect(host.textContent).not.toContain("not editable here");
  expect(host.textContent).toContain("Choose image");
  expect(host.textContent).toContain("Upload");
  const field = host.querySelector<HTMLInputElement>('input[type="url"]');
  expect(field?.value).toBe("https://x.test/old.jpg");
  expect(host.querySelector("img")?.getAttribute("src")).toBe(
    "https://x.test/old.jpg"
  );
});
