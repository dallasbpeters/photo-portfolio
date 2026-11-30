import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, expect, it } from "vitest";
import { page } from "vitest/browser";
import { CreativeEditor } from "../../../../src/boards/creative/CreativeEditor";
import { SvgEditorHost } from "../../../../src/boards/svgEditor/SvgEditorHost";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

/**
 * An SVG layer in a designed frame opens in the SVG editor: by a double
 * click on it, or from its right-click menu, as well as from its bar.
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

const url = `${location.origin}/sites/dallas-images/dp-signature.svg`;
const frame = {
  ...BLANK_ITEM,
  body: "Instagram · Post · square · 1080×1080",
  config: { designed: true },
  height: 540,
  id: "f",
  kind: "frame",
  width: 540,
  x: 0,
  y: 0,
  z: 0,
} as BoardItem;
const svgLayer = {
  ...BLANK_ITEM,
  height: 200,
  id: "s1",
  imageUrl: url,
  kind: "reference",
  rotation: 0,
  thumbUrl: url,
  width: 200,
  x: 100,
  y: 100,
  z: 1,
} as BoardItem;

let latest: BoardItem[] = [];
function Harness() {
  const [items, setItems] = useState([frame, svgLayer]);
  latest = items;
  return (
    <>
      <CreativeEditor
        frameId="f"
        items={items}
        onChange={setItems}
        onClose={() => undefined}
      />
      <SvgEditorHost items={items} />
    </>
  );
}

const mount = async () => {
  host = document.createElement("div");
  host.style.cssText = "width:1400px;height:880px";
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<Harness />));
  await act(() => new Promise((r) => setTimeout(r, 300)));
  return document.querySelector('[data-layer-id="s1"]') as HTMLElement;
};

const opened = async () => {
  await act(() => new Promise((r) => setTimeout(r, 500)));
  return document.querySelector(".svg-editor") !== null;
};

it("opens an SVG layer in the SVG editor on a double click", async () => {
  const layer = await mount();
  act(() => {
    layer.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  });
  expect(await opened()).toBe(true);
});

it("offers Edit SVG on the layer's right-click menu", async () => {
  const layer = await mount();
  const r = layer.getBoundingClientRect();
  act(() => {
    layer.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: r.left + 20,
        clientY: r.top + 20,
      })
    );
  });
  const edit = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === "Edit SVG"
  );
  expect(edit).toBeDefined();
  act(() => edit?.click());
  expect(await opened()).toBe(true);
});

it("deletes shapes inside the SVG, not the SVG from the frame", async () => {
  const layer = await mount();
  act(() => {
    layer.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  });
  expect(await opened()).toBe(true);
  const key = (init: KeyboardEventInit) =>
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          ...init,
        })
      );
    });
  // Everything in the SVG selected, then Delete.
  key({ key: "a", metaKey: true });
  key({ key: "Delete" });
  await act(() => new Promise((r) => setTimeout(r, 100)));
  // The layer is still in the frame, and the editor is still open.
  expect(latest.some((i) => i.id === "s1")).toBe(true);
  expect(document.querySelector(".svg-editor")).not.toBeNull();
  expect(document.querySelector(".svg-editor")?.textContent ?? "").toContain(
    "Select a shape"
  );
});
