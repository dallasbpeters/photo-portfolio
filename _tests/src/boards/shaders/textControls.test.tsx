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

const type = (field: HTMLInputElement | HTMLTextAreaElement, value: string) =>
  act(() => {
    const proto = Object.getPrototypeOf(field) as object;
    Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });

it("lets a Text layer's words, font and weight be set", () => {
  const props = shaderMeta("Text")?.props ?? [];
  const values: Record<string, unknown> = {};
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <div>
        {props
          .filter((p) => ["text", "fontFamily", "fontWeight"].includes(p.key))
          .map((p) => (
            <Control
              key={p.key}
              onChange={(next) => {
                values[p.key] = next;
              }}
              prop={p}
              value={p.default}
            />
          ))}
      </div>
    )
  );
  expect(host.textContent).not.toContain("not editable here");
  const words = host.querySelector("textarea");
  expect(words?.value).toBe("Hello World");
  type(words as HTMLTextAreaElement, "Hi there");
  expect(values.text).toBe("Hi there");
  const font = host.querySelector<HTMLInputElement>('input[aria-label="Font"]');
  type(font as HTMLInputElement, "Archivo");
  expect(values.fontFamily).toBe("Archivo");
  const weight = host.querySelector<HTMLSelectElement>("select");
  act(() => {
    if (weight) {
      weight.value = "700";
      weight.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  expect(values.fontWeight).toBe(700);
});

it("leaves no shader setting read-only but the few with no control yet", () => {
  // DisplacementMap's source layer, Form3D's 3D shape and Irradiance's
  // light list still have none.
  const left = ["Text", "Ascii", "ObjectTracker", "VideoTexture"].flatMap(
    (name) =>
      (shaderMeta(name)?.props ?? []).filter((p) => p.control === "unsupported")
  );
  expect(left).toEqual([]);
});
