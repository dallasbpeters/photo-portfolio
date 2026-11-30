import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";

/**
 * Turning a shape in the SVG editor: the round handle above the selection,
 * dragged round, and the panel's Rotate buttons.
 */

const saveSvgEdit = vi.fn(async (_id: string, _svg: string) => undefined);
vi.mock("../../../../src/boards/io/svgEditEvents", () => ({ saveSvgEdit }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const { SvgEditor } = await import(
  "../../../../src/boards/svgEditor/SvgEditor"
);

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect x="50" y="80" width="100" height="40" fill="#ff5500"/></svg>`;
const URL_OF = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVG)}`;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

const flush = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));

const button = (label: string) =>
  [...document.querySelectorAll("button")].find(
    (b) =>
      b.textContent === label ||
      (b.getAttribute("aria-label") ?? "").startsWith(label)
  ) as HTMLButtonElement | undefined;

const open = async () => {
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
};

/** The saved file's shape, as its corner points. */
const savedBox = async () => {
  await act(() => button("Save")?.click());
  await flush();
  const svg = String(saveSvgEdit.mock.calls.at(-1)?.[1] ?? "");
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const shape = doc.querySelector("path, rect, polygon");
  host?.append(doc.documentElement);
  const box = (shape as SVGGraphicsElement | null)?.getBBox();
  return box;
};

beforeEach(async () => {
  saveSvgEdit.mockClear();
  await page.viewport(1280, 800);
});

afterEach(async () => {
  await act(() => root?.unmount());
  host?.remove();
});

it("shows a rotate handle over a selection, and dragging it turns the shape", async () => {
  await open();
  const handle = button("Rotate: drag round");
  expect(handle).toBeTruthy();
  const at = (handle as HTMLElement).getBoundingClientRect();
  const stage = document
    .querySelector(".svg-editor__stage")
    ?.getBoundingClientRect();
  const fire = (type: string, x: number, y: number) =>
    handle?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        clientX: x,
        clientY: y,
        isPrimary: true,
        pointerId: 7,
      })
    );
  const x0 = at.left + at.width / 2;
  const y0 = at.top + at.height / 2;
  expect(stage).toBeTruthy();
  await act(() => {
    fire("pointerdown", x0, y0);
    // A quarter turn: from above the shape's centre round to its right.
    // The file opens over (300, 120) at 360 wide, so its centre is at
    // (300 + 100 × 1.8, 120 + 100 × 1.8).
    fire("pointermove", 480 + 200, 300);
    fire("pointerup", 480 + 200, 300);
  });
  const box = await savedBox();
  // 100 × 40 turned a quarter: 40 × 100.
  expect(Math.round(box?.width ?? 0)).toBe(40);
  expect(Math.round(box?.height ?? 0)).toBe(100);
});

it("turns the selection a quarter with the Turn right 90° button", async () => {
  await open();
  await act(() => button("Turn right 90°")?.click());
  const box = await savedBox();
  expect(Math.round(box?.width ?? 0)).toBe(40);
  expect(Math.round(box?.height ?? 0)).toBe(100);
});
