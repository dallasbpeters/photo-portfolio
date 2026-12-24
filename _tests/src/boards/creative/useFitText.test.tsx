import { act, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { useFitText } from "../../../../src/boards/creative/useFitText";
import type { BoardItem } from "../../../../src/types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * One text box is drawn twice while its frame is open in the frame editor:
 * on the board behind, and in the editor. Each fits it, and each sets the
 * words a little differently, so each measures another width.
 */

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const start = {
  body: "Hug the words",
  config: null,
  fontSize: 40,
  height: 400,
  id: "t",
  kind: "text",
  textStyle: null,
  width: 600,
  x: 100,
  y: 100,
  z: 1,
} as BoardItem;

function Field({
  item,
  onFit,
  padding,
}: {
  item: BoardItem;
  onFit: (patch: Partial<BoardItem>) => void;
  padding: number;
}) {
  const own = useRef<HTMLTextAreaElement>(null);
  useFitText(own, item, onFit);
  return (
    <textarea
      readOnly
      ref={own}
      style={{ fontSize: 40, height: item.height, padding, width: item.width }}
      value={item.body ?? ""}
    />
  );
}

let latest = start;
let fits = 0;
let setFit: (autosize: string) => void = () => undefined;
let setWidth: (width: number) => void = () => undefined;
function TwoViews() {
  const [item, setItem] = useState(start);
  latest = item;
  setFit = (autosize) => setItem((now) => ({ ...now, config: { autosize } }));
  setWidth = (width) => setItem((now) => ({ ...now, width }));
  const onFit = (patch: Partial<BoardItem>) => {
    fits += 1;
    setItem((now) => ({ ...now, ...patch }));
  };
  return (
    <>
      <Field item={item} onFit={onFit} padding={0} />
      <Field item={item} onFit={onFit} padding={24} />
    </>
  );
}

const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 400));
  });

it("fits a box drawn in two places once each, not back and forth for ever", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  fits = 0;
  act(() => root?.render(<TwoViews />));
  await settle();
  expect(fits).toBe(0);

  act(() => setFit("both"));
  await settle();
  // Each view fits the change it was shown. Neither answers the other's fit.
  expect(fits).toBeGreaterThan(0);
  expect(fits).toBeLessThanOrEqual(2);
  expect(latest.width).toBeLessThan(start.width);
});

it("still fits the height again when the width is dragged", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  fits = 0;
  act(() => root?.render(<TwoViews />));
  act(() => setFit("height"));
  await settle();
  const oneLine = latest.height;
  expect(oneLine).toBeLessThan(start.height);

  act(() => setWidth(220));
  await settle();
  expect(latest.width).toBe(220);
  expect(latest.height).toBeGreaterThan(oneLine);
});
