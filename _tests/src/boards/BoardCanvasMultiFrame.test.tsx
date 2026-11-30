import "../../../src/index.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { BoardCanvas } from "../../../src/boards/BoardCanvas";
import type { BoardItem } from "../../../src/types";

const flush = () =>
  new Promise<void>((r) =>
    requestAnimationFrame(() => requestAnimationFrame(() => r()))
  );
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
const frame = (id: string, x: number, designed: boolean) =>
  ({
    ...base,
    body: id,
    config: designed ? { designed: true } : null,
    height: 200,
    id,
    kind: "frame",
    width: 200,
    x,
    y: 0,
    z: 0,
  }) as BoardItem;
const text = (id: string, x: number) =>
  ({
    ...base,
    body: "Hi",
    height: 40,
    id,
    kind: "text",
    width: 80,
    x,
    y: 80,
    z: 2,
  }) as BoardItem;

let latest: BoardItem[] = [];
function Harness({ start }: { start: BoardItem[] }) {
  const [items, setItems] = useState(start);
  latest = items;
  return (
    <BoardCanvas
      boardId="b"
      items={items}
      keyOf={(i) => i.id}
      onChange={setItems}
      onSelectionChange={() => undefined}
      onWiresChange={() => undefined}
    />
  );
}
const fire = (el: Element, type: string, x: number, y: number, meta = false) =>
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      cancelable: true,
      clientX: x,
      clientY: y,
      isPrimary: true,
      metaKey: meta,
      pointerId: 1,
    })
  );

for (const designed of [false, true]) {
  it(`drags several selected frames, each with its contents (designed: ${designed})`, async () => {
    const host = document.createElement("div");
    host.style.cssText = "width:1200px;height:800px";
    document.body.append(host);
    const root = createRoot(host);
    root.render(
      <Harness
        start={[
          frame("A", 0, designed),
          text("ta", 60),
          frame("B", 400, designed),
          text("tb", 460),
        ]}
      />
    );
    await flush();
    const order = ["A", "ta", "B", "tb"];
    const el = (id: string) =>
      host.querySelectorAll<HTMLElement>("div.board-item")[
        order.indexOf(id)
      ] as HTMLElement;
    const at = (id: string) => {
      const r = el(id).getBoundingClientRect();
      return [r.left + 10, r.top + 10] as const;
    };
    const [ax, ay] = at("A");
    const [bx, by] = at("B");
    fire(el("A"), "pointerdown", ax, ay, true);
    fire(el("A"), "pointerup", ax, ay, true);
    await flush();
    fire(el("B"), "pointerdown", bx, by, true);
    fire(el("B"), "pointerup", bx, by, true);
    await flush();
    fire(el("A"), "pointerdown", ax, ay);
    await flush();
    fire(el("A"), "pointermove", ax + 60, ay);
    await flush();
    fire(el("A"), "pointermove", ax + 120, ay);
    await flush();
    fire(el("A"), "pointerup", ax + 120, ay);
    await flush();
    const x = (id: string) =>
      Math.round(latest.find((i) => i.id === id)?.x ?? -1);
    // Every selected frame moved, and each took what it holds with it.
    const dx = x("A");
    expect(dx).toBeGreaterThan(50);
    expect([x("ta"), x("B"), x("tb")]).toEqual([60 + dx, 400 + dx, 460 + dx]);
    root.unmount();
    host.remove();
  });
}
