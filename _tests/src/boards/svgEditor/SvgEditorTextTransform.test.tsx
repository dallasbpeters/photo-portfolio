import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

/**
 * Text angle in the SVG editor's panel: select text, type a Rotate and a
 * Skew, save, and the file holds live text at that angle.
 */

const saveSvgEdit = vi.fn(async (_id: string, _svg: string) => undefined);
vi.mock("../../../../src/boards/io/svgEditEvents", () => ({ saveSvgEdit }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const { SvgEditor } = await import(
  "../../../../src/boards/svgEditor/SvgEditor"
);

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><text x="40" y="100" font-family="sans-serif" font-size="24">genomics</text></svg>`;
const URL_OF = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVG)}`;

const TURNED_TEXT = /<text transform="rotate\(-15\) skewX\(-20\)"/;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

const flush = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const field = (label: string) =>
  [...document.querySelectorAll("label")]
    .find((l) => l.textContent?.startsWith(label))
    ?.querySelector("input") as HTMLInputElement | undefined;

const type = async (input: HTMLInputElement, value: string) => {
  const set = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set;
  await act(() => {
    set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

it("turns and slants the selected text from the panel, and saves it as text", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() => {
    root?.render(
      <SvgEditor
        itemId="item-1"
        onClose={() => undefined}
        rect={new DOMRect(300, 120, 360, 360)}
        url={URL_OF}
      />
    );
  });
  await flush();
  await flush();
  await act(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "a", metaKey: true })
    );
  });
  await flush();
  const rotate = field("Rotate (°)");
  const skew = field("Skew (°)");
  expect(rotate).toBeTruthy();
  expect(skew).toBeTruthy();
  if (!(rotate && skew)) {
    return;
  }
  await type(rotate, "-15");
  await type(skew, "20");
  await flush();
  expect(field("Rotate (°)")?.value).toBe("-15");
  expect(field("Skew (°)")?.value).toBe("20");
  const save = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === "Save"
  );
  await act(() => save?.click());
  await flush();
  const svg = String(saveSvgEdit.mock.calls.at(-1)?.[1] ?? "");
  expect(svg).toContain("genomics");
  expect(svg).toContain("<text");
  // SVG's skewX leans the tops left for a positive angle: a lean to the
  // right of 20° is written skewX(-20).
  expect(svg).toMatch(TURNED_TEXT);
});
