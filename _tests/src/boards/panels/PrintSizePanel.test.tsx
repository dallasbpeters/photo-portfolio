import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PrintSizePanel } from "../../../../src/boards/panels/PrintSizePanel";
import type { BoardItem } from "../../../../src/types";
import "../../../../src/index.css";
import "../../../../src/boards/panels/CanvasMenu.css";

/** Picking a print size in inches, and handing it on as a size id. */

const RESIZE = /Resize/;
const SWAP = /Swap/;
const COPY = /Make a copy/;
const SIXTEEN_BY_TWENTY = /^16×20$/;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const render = (body: string | null, onFit = vi.fn()) => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <PrintSizePanel
        frame={{ body, id: "f", kind: "frame" } as BoardItem}
        onCancel={vi.fn()}
        onFit={onFit}
      />
    )
  );
  return onFit;
};

const button = (name: RegExp) =>
  [...(host?.querySelectorAll("button") ?? [])].find(
    (b) => name.test(b.textContent ?? "") || name.test(b.ariaLabel ?? "")
  ) as HTMLButtonElement;

describe("PrintSizePanel", () => {
  it("starts at 8×10 at 300 DPI and resizes to it", () => {
    const onFit = render("My frame");
    expect(host?.textContent).toContain("2400 × 3000 px at 300 DPI");
    act(() => button(RESIZE).click());
    expect(onFit).toHaveBeenCalledWith("print-in:8x10@300", "resize");
  });

  it("picks a preset, swaps to landscape, and copies", () => {
    const onFit = render("Print · 8×10 in · 2400×3000");
    act(() => button(SIXTEEN_BY_TWENTY).click());
    act(() => button(SWAP).click());
    act(() => button(COPY).click());
    expect(onFit).toHaveBeenCalledWith("print-in:20x16@300", "copy");
  });

  it("opens at the frame's own print size", () => {
    render("Print · 5×7 in · 750×1050");
    expect(host?.textContent).toContain("750 × 1050 px at 150 DPI");
  });
});
