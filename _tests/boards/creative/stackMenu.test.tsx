import "../../../index.css";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { CreativeEditor } from "../../../boards/creative/CreativeEditor";
import { layoutStacks, stackOf } from "../../../config/stackLayout";
import type { BoardItem } from "../../../types";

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
  const [items, setItems] = useState([
    frame,
    rect,
    { ...rect, id: "b", x: 300, y: 300, z: 2 },
  ]);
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

/** Opens the left side's Layers panel (CreativeRail.tsx), if not open. */
const openLayers = () => {
  const tab = document.querySelector<HTMLButtonElement>(
    '.creative__tab[title="Layers"]'
  );
  if (tab?.getAttribute("aria-pressed") !== "true") {
    act(() => tab?.click());
  }
};

describe("auto layout in the frame editor", () => {
  it("right-click on one of two selected layers stacks both", () => {
    host = document.createElement("div");
    host.style.cssText = "width:1200px;height:800px";
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(<Harness />));
    const rows = [...document.querySelectorAll(".creative__layer-row")];
    act(() => (rows[0] as HTMLButtonElement).click());
    act(() =>
      rows[1]?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, shiftKey: true })
      )
    );
    const layer = document.querySelector('[data-layer-id="a"]') as Element;
    const at = { bubbles: true, button: 2, clientX: 300, clientY: 300 };
    act(() => {
      layer.dispatchEvent(new PointerEvent("pointerdown", at));
      layer.dispatchEvent(
        new MouseEvent("contextmenu", { ...at, cancelable: true })
      );
    });
    act(() => button("Add auto layout")?.click());
    const stack = latest.find((i) => stackOf(i));
    expect(stack && [...(stackOf(stack)?.children ?? [])].sort()).toEqual([
      "a",
      "b",
    ]);
  });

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

    // Dragged by its header: it goes where it is put, and stays there.
    localStorage.removeItem("stack-panel:position");
    const head = panel?.querySelector(".stack-panel__head") as HTMLElement;
    const from = (panel as HTMLElement).getBoundingClientRect();
    const at = (x: number, y: number) => ({
      bubbles: true,
      button: 0,
      clientX: x,
      clientY: y,
      pointerId: 1,
    });
    act(() => {
      head.dispatchEvent(
        new PointerEvent("pointerdown", at(from.left + 40, from.top + 10))
      );
      window.dispatchEvent(
        new PointerEvent("pointermove", at(from.left - 300, from.top + 210))
      );
    });
    // Mid-drag it still floats: a class lost while dragging dropped it to the
    // page's left edge, where it could not be moved.
    const during = document.querySelector(".stack-panel") as HTMLElement;
    expect(getComputedStyle(during).position).toBe("fixed");
    expect(Math.round(during.getBoundingClientRect().left - from.left)).toBe(
      -340
    );
    act(() => {
      window.dispatchEvent(
        new PointerEvent("pointerup", at(from.left - 300, from.top + 210))
      );
    });
    const moved = (
      document.querySelector(".stack-panel") as HTMLElement
    ).getBoundingClientRect();
    expect(Math.round(moved.left - from.left)).toBe(-340);
    expect(Math.round(moved.top - from.top)).toBe(200);

    // Grabbed by an empty spot in the body, not only the header.
    const body2 = document.querySelector(".stack-panel__body") as HTMLElement;
    const before = moved;
    act(() => {
      body2.dispatchEvent(
        new PointerEvent("pointerdown", at(before.left + 5, before.top + 60))
      );
      window.dispatchEvent(
        new PointerEvent("pointermove", at(before.left + 105, before.top + 60))
      );
      window.dispatchEvent(
        new PointerEvent("pointerup", at(before.left + 105, before.top + 60))
      );
    });
    const again = (
      document.querySelector(".stack-panel") as HTMLElement
    ).getBoundingClientRect();
    expect(Math.round(again.left - before.left)).toBe(100);

    // A border width for each side, not one for all four.
    const field = (heading: string, label: string) => {
      const set = [...document.querySelectorAll(".stack-controls__row")].find(
        (f) => f.querySelector("legend")?.textContent === heading
      );
      return [...(set?.querySelectorAll(".stack-controls__field") ?? [])]
        .find((f) => f.textContent?.startsWith(label))
        ?.querySelector("input") as HTMLInputElement;
    };
    const type = (input: HTMLInputElement, value: string) =>
      act(() => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value"
        )?.set?.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    type(field("Border width", "Bottom"), "6");
    type(field("Border width", "Left"), "2");
    const bordered = latest.find((i) => stackOf(i));
    expect(
      (bordered?.config as { borderWidths?: unknown } | undefined)?.borderWidths
    ).toEqual({ bottom: 6, left: 2, right: 0, top: 0 });

    act(() => button("Across")?.click());
    const after = latest.find((i) => stackOf(i));
    expect(after && stackOf(after)?.direction).toBe("horizontal");

    // The stack is a group in the layers list; drag "b" onto it to put it in.
    const row = (id: string) =>
      document.querySelector(`[data-row="${id}"]`) as HTMLElement;
    const stackId = after?.id ?? "";
    expect(row(stackId).hasAttribute("data-stack")).toBe(true);
    // It starts closed; its fold opens it to list what it holds.
    expect(row("a")).toBeNull();
    act(() =>
      (
        row(stackId).querySelector(".creative__layer-fold") as HTMLButtonElement
      ).click()
    );
    expect(row("a").style.getPropertyValue("--layer-depth")).toBe("1");
    openLayers();
    const grab = row("b").querySelector(
      ".creative__layer-row"
    ) as HTMLButtonElement;
    const target = row(stackId).getBoundingClientRect();
    const from2 = grab.getBoundingClientRect();
    const p = (y: number) => ({
      bubbles: true,
      button: 0,
      clientX: from2.left + 20,
      clientY: y,
      pointerId: 2,
    });
    act(() => {
      grab.dispatchEvent(new PointerEvent("pointerdown", p(from2.top + 5)));
    });
    act(() => {
      grab.dispatchEvent(
        new PointerEvent("pointermove", p(target.top + target.height * 0.7))
      );
    });
    act(() => {
      grab.dispatchEvent(
        new PointerEvent("pointerup", p(target.top + target.height * 0.7))
      );
    });
    const grouped = latest.find((i) => i.id === stackId);
    expect(grouped && stackOf(grouped)?.children).toEqual(["a", "b"]);

    // An item a stack holds gets its own sizing in the panel.
    // The first click after a drag is the drag's own, and is ignored.
    const rowA = row("a").querySelector(
      ".creative__layer-row"
    ) as HTMLButtonElement;
    act(() => rowA.click());
    act(() => rowA.click());
    const itemPanel = document.querySelector(".stack-panel") as HTMLElement;
    expect(itemPanel.textContent).toContain("In auto layout");
    const fill = [...itemPanel.querySelectorAll("button")].find(
      (b) => b.textContent === "Fill"
    ) as HTMLButtonElement;
    act(() => fill.click());
    const sized = latest.find((i) => i.id === stackId);
    expect(sized && stackOf(sized)?.items?.a?.w).toBe("fill");
  });
});
