import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";

/**
 * The SVG editor as it opens over an item: it loads the file, the panel
 * follows the selection, Unite works from the panel, and Save hands the
 * file to the board's save.
 */

const saveSvgEdit = vi.fn(async (_id: string, _svg: string) => undefined);
vi.mock("../../../../src/boards/io/svgEditEvents", () => ({ saveSvgEdit }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const { SvgEditor } = await import(
  "../../../../src/boards/svgEditor/SvgEditor"
);

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <rect x="20" y="20" width="100" height="100" fill="#ff5500"/>
  <circle cx="120" cy="120" r="60" fill="#041045"/>
</svg>`;
const URL_OF = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVG)}`;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

const flush = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));

/** A button by its words, or by its label when it is an icon. */
const UNITE = "Unite: join into one shape";

const button = (label: string) =>
  [...document.querySelectorAll("button")].find(
    (b) => b.textContent === label || b.getAttribute("aria-label") === label
  ) as HTMLButtonElement | undefined;

// A desktop window: in a narrow one the side panels cover the stage.
beforeEach(async () => {
  await page.viewport(1280, 800);
});

afterEach(async () => {
  await act(() => root?.unmount());
  host?.remove();
});

describe("SvgEditor", () => {
  it("edits an SVG and saves it back", async () => {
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
    expect(document.querySelector(".svg-editor__canvas")).not.toBeNull();
    expect(document.body.textContent).toContain("Select a shape");

    // ⌘A selects both shapes; the panel offers to combine them.
    await act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "a", metaKey: true })
      );
    });
    expect(button(UNITE)).toBeTruthy();
    expect(document.body.textContent).toContain("Appearance");

    await act(() => button(UNITE)?.click());
    expect(button(UNITE)).toBeUndefined();

    await act(() => button("Save")?.click());
    await flush();
    const [id, svg] = saveSvgEdit.mock.calls[0] ?? [];
    expect(id).toBe("item-1");
    const saved = new DOMParser().parseFromString(svg ?? "", "image/svg+xml");
    expect(saved.documentElement.getAttribute("viewBox")).toBe("0 0 200 200");
    expect(saved.querySelectorAll("path, rect, circle")).toHaveLength(1);
  });

  it("places text with the Text tool and saves it", async () => {
    saveSvgEdit.mockClear();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(() => {
      root?.render(
        <div style={{ height: 600, position: "relative", width: 900 }}>
          <SvgEditor itemId="item-2" onClose={() => undefined} url={URL_OF} />
        </div>
      );
    });
    await flush();
    await flush();
    await act(() => button("Text")?.click());
    const canvas = document.querySelector(
      ".svg-editor__canvas"
    ) as HTMLCanvasElement;
    const box = canvas.getBoundingClientRect();
    const at = {
      bubbles: true,
      clientX: box.left + box.width / 2,
      clientY: box.top + box.height / 2,
      pointerId: 1,
    };
    await act(() => {
      canvas.dispatchEvent(new PointerEvent("pointerdown", at));
      canvas.dispatchEvent(new MouseEvent("mousedown", at));
      window.dispatchEvent(new PointerEvent("pointerup", at));
      // Released where paper.js hears it, or it thinks the button is still down.
      canvas.dispatchEvent(new MouseEvent("mouseup", at));
    });
    await flush();
    const field = document.querySelector(
      ".svg-editor__text-field"
    ) as HTMLTextAreaElement | null;
    expect(field).not.toBeNull();
    await act(() => {
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value"
      )?.set?.call(field, "Hello");
      field?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(() => {
      field?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Enter" })
      );
    });
    // Done typing: back to Select, so the next drag moves the text.
    expect(button("Select")?.getAttribute("aria-pressed")).toBe("true");
    await act(() => button("Save")?.click());
    await flush();
    const [, svg] = saveSvgEdit.mock.calls[0] ?? [];
    expect(svg).toContain(">Hello<");
  });

  it("Shift-click adds a second shape to the selection", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(() => {
      root?.render(
        <div style={{ height: 600, position: "relative", width: 900 }}>
          <SvgEditor itemId="item-4" onClose={() => undefined} url={URL_OF} />
        </div>
      );
    });
    await flush();
    await flush();
    const canvas = document.querySelector(
      ".svg-editor__canvas"
    ) as HTMLCanvasElement;
    const frame = (
      document.querySelector(".svg-editor__artboard") as HTMLElement
    ).getBoundingClientRect();
    // A click at (x, y) in the file's own 200 × 200 units.
    const click = (x: number, y: number, shiftKey = false) => {
      const at = {
        bubbles: true,
        button: 0,
        clientX: frame.left + (x / 200) * frame.width,
        clientY: frame.top + (y / 200) * frame.height,
        shiftKey,
      };
      canvas.dispatchEvent(new MouseEvent("mousedown", at));
      // paper.js hears the release on the document, where it bubbles to.
      canvas.dispatchEvent(new MouseEvent("mouseup", at));
    };
    const shift = (type: "keydown" | "keyup") =>
      document.body.dispatchEvent(
        new KeyboardEvent(type, { bubbles: true, key: "Shift", shiftKey: true })
      );
    await act(() => click(40, 40));
    expect(document.body.textContent).toContain("Appearance");
    expect(button(UNITE)).toBeUndefined();
    // Shift held as a person holds it: pressed on the keyboard first.
    await act(() => {
      shift("keydown");
      click(160, 160, true);
      shift("keyup");
    });
    expect(button(UNITE)).toBeTruthy();
  });

  it("opens in place over its item, with the right panel and a turning tool bar", async () => {
    localStorage.removeItem("svg-editor-tools:across");
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const at = new DOMRect(300, 160, 360, 360);
    await act(() => {
      root?.render(
        <SvgEditor
          itemId="item-5"
          onClose={() => undefined}
          rect={at}
          url={URL_OF}
        />
      );
    });
    await flush();
    await flush();
    // The file's 200 × 200 frame lies exactly over the item on the board.
    const board = (
      document.querySelector(".svg-editor__artboard") as HTMLElement
    ).getBoundingClientRect();
    expect(Math.round(board.left)).toBe(300);
    expect(Math.round(board.width)).toBe(360);
    // Properties, layers and the artboard are in the right panel, on tabs.
    localStorage.removeItem("svg-editor:tab");
    const panel = document.querySelector(
      ".svg-editor-inspector"
    ) as HTMLElement;
    expect(panel).not.toBeNull();
    await act(() => button("Layers")?.click());
    expect(panel.querySelector(".svg-editor-layers")).not.toBeNull();
    await act(() => button("Artboard")?.click());
    expect(panel.textContent).toContain("Artboard (viewBox)");
    await act(() => button("Properties")?.click());
    // Save is at the foot of the panel. The tool bar runs down the left,
    // and turns to run across.
    expect(panel.textContent).toContain("Save");
    const bar = document.querySelector(".svg-editor__toolbar") as HTMLElement;
    expect(bar.classList.contains("svg-editor__toolbar--down")).toBe(true);
    await act(() => button("Run the tools across")?.click());
    expect(bar.classList.contains("svg-editor__toolbar--down")).toBe(false);
    localStorage.removeItem("svg-editor-tools:across");
  });

  it("moves the tool bar by its grip and remembers where", async () => {
    localStorage.removeItem("svg-editor-tools:position");
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(() => {
      root?.render(
        <SvgEditor itemId="item-3" onClose={() => undefined} url={URL_OF} />
      );
    });
    await flush();
    const bar = document.querySelector(".svg-editor__toolbar") as HTMLElement;
    const grip = bar.querySelector(".board-header__grip") as HTMLElement;
    const from = grip.getBoundingClientRect();
    const at = (x: number, y: number) => ({
      bubbles: true,
      button: 0,
      clientX: x,
      clientY: y,
      pointerId: 1,
    });
    await act(() => {
      grip.dispatchEvent(
        new PointerEvent("pointerdown", at(from.left + 2, from.top + 2))
      );
      window.dispatchEvent(
        new PointerEvent("pointermove", at(from.left + 302, from.top + 202))
      );
      window.dispatchEvent(
        new PointerEvent("pointerup", at(from.left + 302, from.top + 202))
      );
    });
    const moved = bar.getBoundingClientRect();
    expect(Math.round(moved.left - from.left)).toBeGreaterThan(250);
    expect(Math.round(moved.top - from.top)).toBeGreaterThan(150);
    expect(localStorage.getItem("svg-editor-tools:position")).not.toBeNull();
    localStorage.removeItem("svg-editor-tools:position");
  });
});
