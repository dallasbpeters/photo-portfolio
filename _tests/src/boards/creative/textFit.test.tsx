import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, expect, it } from "vitest";
import { page } from "vitest/browser";
import { CreativeEditor } from "../../../../src/boards/creative/CreativeEditor";
import { textFitOf } from "../../../../src/boards/creative/textFit";
import type { BoardItem } from "../../../../src/types";

/** Explicit fit choices resize text; reopening a frame keeps its saved boxes. */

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
  creditName: null,
  creditUrl: null,
  imageUrl: null,
  nodeType: null,
  photoId: null,
  result: null,
  runError: null,
  runState: null,
  textStyle: null,
  thumbUrl: null,
};
const frame = {
  ...base,
  body: "F",
  config: null,
  fontSize: null,
  height: 1080,
  id: "f",
  kind: "frame",
  width: 1080,
  x: 0,
  y: 0,
  z: 0,
} as BoardItem;
const text = (autosize: string, body: string) =>
  ({
    ...base,
    body,
    config: { autosize },
    fontSize: 40,
    height: 400,
    id: "t",
    kind: "text",
    width: 600,
    x: 100,
    y: 100,
    z: 1,
  }) as BoardItem;

let latest: BoardItem[] = [];
let requestFit: (fit: string) => void = () => undefined;
function Harness({ start }: { start: BoardItem[] }) {
  const [items, setItems] = useState(start);
  latest = items;
  requestFit = (fit) =>
    setItems((current) =>
      current.map((item) =>
        item.id === "t"
          ? { ...item, config: { ...item.config, autosize: fit } }
          : item
      )
    );
  return (
    <CreativeEditor
      frameId="f"
      items={items}
      onChange={setItems}
      onClose={() => undefined}
    />
  );
}
const render = async (start: BoardItem[]) => {
  host = document.createElement("div");
  host.style.cssText = "width:1200px;height:800px";
  document.body.append(host);
  root = createRoot(host);
  const target = start.find((item) => item.id === "t");
  const fit = target ? textFitOf(target) : "fixed";
  const fixed = start.map((item) =>
    item.id === "t"
      ? { ...item, config: { ...item.config, autosize: null } }
      : item
  );
  act(() => root?.render(<Harness start={fixed} />));
  act(() => requestFit(fit));
  await act(async () => await new Promise((r) => setTimeout(r, 50)));
  return latest.find((i) => i.id === "t") as BoardItem;
};

it("fits the height to the lines, keeping the width", async () => {
  const one = await render([frame, text("height", "One line")]);
  expect(one.width).toBe(600);
  expect(one.height).toBeLessThan(100);
  act(() => root?.unmount());
  host?.remove();
  const three = await render([frame, text("height", "One\nTwo\nThree")]);
  expect(three.height).toBeGreaterThan(one.height * 2.5);
});

it("hugs the text both ways", async () => {
  const t = await render([frame, text("both", "Hi")]);
  expect(t.width).toBeLessThan(150);
  expect(t.height).toBeLessThan(100);
});

it("leaves a fixed box alone", async () => {
  const t = await render([frame, text("fixed", "Hi")]);
  expect(t).toMatchObject({ height: 400, width: 600 });
});

it("hugs a line without wrapping its last word", async () => {
  // offsetWidth rounds, so a line 0.4px wider than its rounded width fitted a
  // box a fraction too narrow and the last word dropped onto a hidden line.
  // Several phrases, so at least one lands on a fractional width.
  const phrases = [
    "Pretext launch kickoff",
    "Systems flow, in and out",
    "Will it fit? Every word",
    "illuminate millimetre",
  ];
  const singleLine = await render([frame, text("both", "Hi")]);
  for (const phrase of phrases) {
    act(() => root?.unmount());
    host?.remove();
    // biome-ignore lint/performance/noAwaitInLoops: each render replaces the last on one shared root, so they must run in turn
    const t = await render([frame, text("both", phrase)]);
    const area = host?.querySelector("textarea") as HTMLTextAreaElement;
    expect(t.height).toBe(singleLine.height);
    expect(area.scrollHeight).toBeLessThanOrEqual(area.clientHeight + 1);
  }
});

it("lets the text box being edited take its own clicks", async () => {
  // Triple-click and drag-select need the press to reach the editor
  // untouched; the board used to take it for a marquee and cancel it.
  await render([frame, text("fixed", "Select these words")]);
  const layer = host?.querySelector('[data-layer-id="t"]') as HTMLElement;
  act(() => {
    layer.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  });
  await act(async () => await new Promise((r) => setTimeout(r, 30)));
  // Typing is in the rich text editor laid over the box, toolbar and all.
  const editor = host?.querySelector(
    '.rich-field [role="textbox"]'
  ) as HTMLElement;
  expect(editor?.isContentEditable).toBe(true);
  expect(host?.querySelector('[aria-label="Bold"]')).not.toBeNull();
  const press = new PointerEvent("pointerdown", {
    bubbles: true,
    button: 0,
    cancelable: true,
    clientX: 10,
    clientY: 10,
    pointerId: 1,
  });
  act(() => {
    editor.dispatchEvent(press);
  });
  await act(async () => await new Promise((r) => setTimeout(r, 30)));
  expect(press.defaultPrevented).toBe(false);
  expect(host?.querySelector('.rich-field [role="textbox"]')).not.toBeNull();
});
