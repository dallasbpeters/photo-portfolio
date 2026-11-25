import "../../index.css";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { layoutStacks, stackOf } from "../../../config/stackLayout";
import type { BoardItem } from "../../types";
import { CreativeEditor } from "./CreativeEditor";

/**
 * Auto layout from the frame editor's right-click menu, and its settings in
 * the floating panel rather than squeezed into the layer bar.
 */

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});
beforeAll(async () => {
  await page.viewport(1440, 900);
});

const base = {
  body: null,
  config: null,
  creditName: null,
  creditUrl: null,
  fontSize: null,
  imageUrl: null,
  nodeType: null,
  photoId: null,
  result: null,
  runError: null,
  runState: null,
  textStyle: null,
  thumbUrl: null,
};
const frame: BoardItem = {
  ...base,
  body: "Instagram · Post · square · 1080×1080",
  height: 540,
  id: "f",
  kind: "frame",
  width: 540,
  x: 0,
  y: 0,
  z: 0,
};
const rect: BoardItem = {
  ...base,
  config: {
    fill: "#f55c3e",
    opacity: 1,
    radius: 0,
    stroke: "#00000000",
    strokeWidth: 0,
    tool: "rect",
  },
  height: 100,
  id: "a",
  kind: "drawing",
  width: 100,
  x: 100,
  y: 100,
  z: 1,
};

let latest: BoardItem[] = [];
function Harness() {
  const [items, setItems] = useState([frame, rect]);
  latest = items;
  return (
    <CreativeEditor
      frameId="f"
      items={items}
      onChange={(next) => setItems(layoutStacks(next))}
      onClose={() => undefined}
    />
  );
}

const button = (text: string) =>
  [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text)
  ) as HTMLButtonElement | undefined;

describe("auto layout in the frame editor", () => {
  it("is added from the right-click menu and set in a floating panel", () => {
    host = document.createElement("div");
    host.style.cssText = "width:1200px;height:800px";
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(<Harness />));

    const layer = document.querySelector('[data-layer-id="a"]');
    expect(layer).not.toBeNull();
    act(() => {
      layer?.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: 300,
          clientY: 300,
        })
      );
    });
    act(() => button("Add auto layout")?.click());

    const stack = latest.find((i) => stackOf(i));
    expect(stack && stackOf(stack)?.children).toEqual(["a"]);
    expect(document.querySelector(".creative__bar .stack-controls")).toBeNull();
    const panel = document.querySelector(".stack-panel");
    expect(panel?.textContent).toContain("Auto layout");
    // Floating over the editor, its own width, nothing spilling out sideways.
    const box = panel?.getBoundingClientRect();
    expect(getComputedStyle(panel as Element).position).toBe("fixed");
    expect(box?.width).toBeGreaterThan(250);
    const body = panel?.querySelector(".stack-panel__body") as HTMLElement;
    expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth + 1);

    act(() => button("Across")?.click());
    const after = latest.find((i) => stackOf(i));
    expect(after && stackOf(after)?.direction).toBe("horizontal");
  });
});
