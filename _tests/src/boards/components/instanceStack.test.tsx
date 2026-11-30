import "../../../../src/index.css";
import { act, Profiler } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { InstanceLayers } from "../../../../src/boards/components/InstanceView";
import type { BrandComponent } from "../../../../src/boards/components/model";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

/**
 * A copy of a component with an auto layout: its outer box fills the copy,
 * so the fill and border are the copy's edges, and its text is measured on
 * the page, so longer words grow the box instead of being cut off.
 */

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const LONG =
  "The estimator reviews the drawing, the missing finish, and labor and setup times from two similar jobs, then sends it on.";

const component: BrandComponent = {
  height: 100,
  id: "c1",
  kitId: "k",
  layers: [
    {
      body: null,
      config: {
        fill: "#00161d",
        stack: {
          align: "start",
          children: ["t"],
          direction: "vertical",
          gap: 0,
          padding: { bottom: 10, left: 10, right: 10, top: 10 },
          shadow: null,
        },
        stroke: "#2b7fff",
        strokeWidth: 4,
        tool: "rect",
      },
      fontSize: null,
      height: 100,
      imageUrl: null,
      kind: "drawing",
      lid: "s",
      thumbUrl: null,
      width: 300,
      x: 0,
      y: 0,
    },
    {
      body: LONG,
      config: { autosize: "height" },
      fontSize: 18,
      height: 24,
      imageUrl: null,
      kind: "text",
      lid: "t",
      thumbUrl: null,
      width: 280,
      x: 10,
      y: 10,
    },
  ],
  name: "Step",
  placement: {},
  props: [],
  updatedAt: "",
  width: 300,
};

const copy = {
  ...BLANK_ITEM,
  config: { component: "c1", props: {} },
  height: 260,
  id: "copy",
  kind: "component",
  width: 300,
  x: 0,
  y: 0,
  z: 1,
} as BoardItem;

it("fills the copy with the outer box and grows text to its words", async () => {
  host = document.createElement("div");
  host.style.cssText = "position:relative;width:300px;height:260px";
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<InstanceLayers component={component} item={copy} />));
  // The font loads and the text is measured, then laid out again.
  for (let i = 0; i < 20; i += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: waiting for layout to settle
    await act(() => new Promise((r) => setTimeout(r, 50)));
  }
  const [outer, text] = [
    ...document.querySelectorAll<HTMLElement>(".instance__layer"),
  ];
  expect(outer?.style.height).toBe("260px");
  expect(outer?.style.width).toBe("300px");
  expect(Number.parseFloat(text?.style.height ?? "0")).toBeGreaterThan(48);
});

it("settles: a copy stops measuring, even where the layout sizes the text", async () => {
  // Saved hugging its words, but the stack fills it across: the two sizes
  // never agree, which once measured forever and froze the board.
  const mismatched: BrandComponent = {
    ...component,
    layers: component.layers.map((l) =>
      l.lid === "t" ? { ...l, config: { autosize: "both" } } : l
    ),
  };
  // And a component with no stack, whose measurements are never used.
  const plain: BrandComponent = {
    ...component,
    id: "c2",
    layers: component.layers.filter((l) => l.lid === "t"),
  };
  let renders = 0;
  host = document.createElement("div");
  host.style.cssText = "position:relative;width:600px;height:300px";
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <Profiler
        id="copies"
        onRender={() => {
          renders += 1;
        }}
      >
        <InstanceLayers component={mismatched} item={copy} />
        <InstanceLayers component={plain} item={{ ...copy, id: "copy2" }} />
      </Profiler>
    )
  );
  const wait = () => act(() => new Promise((r) => setTimeout(r, 500)));
  await wait();
  const settled = renders;
  await wait();
  await wait();
  expect(renders).toBe(settled);
  expect(settled).toBeLessThan(20);
});
