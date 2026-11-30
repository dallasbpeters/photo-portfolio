import "../../../src/index.css";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { BoardCanvas } from "../../../src/boards/BoardCanvas";
import type { BoardItem } from "../../../src/types";

/**
 * A design frame dropped onto another so each one's centre sits in the
 * other used to lift the selection from one to the other and back forever:
 * React gave up ("Maximum update depth") and the canvas went blank.
 */

const flush = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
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

const frame = (id: string, x: number, y: number, w: number, h: number) =>
  ({
    ...base,
    body: id,
    config: { designed: true },
    height: h,
    id,
    kind: "frame",
    width: w,
    x,
    y,
    z: 0,
  }) as BoardItem;

it("keeps drawing when a design frame sits over another, each centre in the other", async () => {
  const items = [
    frame("big", 0, 0, 400, 300),
    frame("small", 150, 100, 200, 150),
    {
      ...base,
      body: "Words",
      height: 40,
      id: "t",
      kind: "text",
      width: 120,
      x: 200,
      y: 160,
      z: 2,
    } as BoardItem,
  ];
  const errors: string[] = [];
  const picks: (string | null)[] = [];
  const onError = (e: ErrorEvent) => errors.push(e.message);
  window.addEventListener("error", onError);
  const log = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(args.map(String).join(" "));
  };
  const host = document.createElement("div");
  host.style.cssText = "width:1200px;height:800px";
  document.body.append(host);
  const root = createRoot(host);
  root.render(
    <BoardCanvas
      boardId="board-1"
      items={items}
      keyOf={(i) => i.id}
      onChange={() => undefined}
      onSelectionChange={(i) => picks.push(i?.id ?? null)}
      onWiresChange={() => undefined}
    />
  );
  await flush();
  const small =
    host.querySelector<HTMLElement>('[data-item-id="small"]') ??
    host.querySelectorAll<HTMLElement>("div.board-item")[1];
  small?.dispatchEvent(
    new PointerEvent("pointerdown", {
      bubbles: true,
      button: 0,
      cancelable: true,
      isPrimary: true,
      pointerId: 1,
    })
  );
  await new Promise((r) => setTimeout(r, 300));
  window.removeEventListener("error", onError);
  console.error = log;
  // One press, one settled selection: not a selection flipping between the
  // two frames on every render.
  expect(picks.length).toBeGreaterThan(0);
  expect(picks.length).toBeLessThan(6);
  expect(errors.filter((m) => m.includes("Maximum update depth"))).toEqual([]);
  expect(host.querySelectorAll("div.board-item").length).toBe(3);
  root.unmount();
  host.remove();
});
