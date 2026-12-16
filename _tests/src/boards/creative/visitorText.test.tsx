import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { beforeAll, expect, it } from "vitest";
import { page } from "vitest/browser";
import { isVisitorText } from "../../../../config/visitorText";
import { CreativeEditor } from "../../../../src/boards/creative/CreativeEditor";
import type { BoardItem } from "../../../../src/types";

/**
 * Opening a text layer to visitors: from the right-click menu on the words,
 * and as the first control in the text's bar, where it can't scroll away.
 */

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
  body: "Page",
  height: 540,
  id: "f",
  kind: "frame",
  width: 540,
  x: 0,
  y: 0,
  z: 0,
};
const words: BoardItem = {
  ...base,
  body: "Start with the way you quote today",
  fontSize: 32,
  height: 80,
  id: "t",
  kind: "text",
  width: 400,
  x: 60,
  y: 60,
  z: 1,
};

let latest: BoardItem[] = [];
function Harness() {
  const [items, setItems] = useState([frame, words]);
  latest = items;
  return (
    <CreativeEditor
      frameId="f"
      items={items}
      onChange={setItems}
      onClose={() => undefined}
    />
  );
}

const button = (text: string) =>
  [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text)
  );

it("opens a text layer to visitors from its right-click menu", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<Harness />));
  await act(async () => await new Promise((r) => setTimeout(r, 50)));

  const layer = document.querySelector('[data-layer-id="t"]') as HTMLElement;
  const box = layer.getBoundingClientRect();
  act(() => {
    layer.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: box.left + box.width / 2,
        clientY: box.top + box.height / 2,
      })
    );
  });
  act(() => button("Let visitors and clients edit these words")?.click());
  const text = latest.find((i) => i.id === "t") as BoardItem;
  expect(isVisitorText(text)).toBe(true);

  // Picked, its bar leads with the switch, pressed.
  const bar = document.querySelector(".creative__bar") as HTMLElement;
  const first = bar.querySelector("button") as HTMLButtonElement;
  expect(first.getAttribute("aria-label")).toContain("edit password");
  expect(first.getAttribute("aria-pressed")).toBe("true");

  act(() => root.unmount());
  host.remove();
});
