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

it("lets VideoTexture's video be set, rather than showing it read-only", () => {
  const url = shaderMeta("VideoTexture")?.props.find((p) => p.key === "url");
  if (!url) {
    throw new Error("VideoTexture has no url prop");
  }
  expect(url.control).toBe("video-upload");
  let value: unknown = "https://x.test/old.mp4";
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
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
  expect(host.textContent).not.toContain("not editable here");
  expect(host.textContent).toContain("Upload video");
  const field = host.querySelector<HTMLInputElement>('input[type="url"]');
  expect(field?.value).toBe("https://x.test/old.mp4");
  expect(host.querySelector("video")?.getAttribute("src")).toBe(
    "https://x.test/old.mp4"
  );
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set?.call(field, "https://x.test/new.mp4");
    field?.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(value).toBe("https://x.test/new.mp4");
});
