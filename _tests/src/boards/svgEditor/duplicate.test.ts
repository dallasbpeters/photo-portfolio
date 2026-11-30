import { afterEach, expect, it } from "vitest";
import {
  duplicateSelection,
  NUDGE_PX,
} from "../../../../src/boards/svgEditor/duplicate";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import { shortcutFor } from "../../../../src/boards/svgEditor/shortcuts";

const SQUARE = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <path d="M10 10h40v40h-40z" fill="#ff0000"/>
  <rect x="60" y="60" width="20" height="20" fill="#0000ff"/>
</svg>`;

let canvas: HTMLCanvasElement | null = null;
let engine: SvgEditorEngine | null = null;

const open = () => {
  canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  document.body.append(canvas);
  engine = new SvgEditorEngine(canvas, SQUARE);
  return engine;
};

afterEach(() => {
  engine?.destroy();
  canvas?.remove();
  engine = null;
  canvas = null;
});

it("duplicates the selected path above itself, nudged, with the copy selected", () => {
  const e = open();
  const [red] = e.root.children;
  if (!red) {
    throw new Error("no path");
  }
  red.data.fx = { blur: 2 };
  e.select(red);
  const before = e.root.children.length;
  const [copy] = duplicateSelection(e);
  expect(e.root.children.length).toBe(before + 1);
  expect(copy?.index).toBe(red.index + 1);
  const step = NUDGE_PX / e.scope.view.zoom;
  expect(copy?.bounds.x).toBeCloseTo(red.bounds.x + step, 3);
  expect(copy?.bounds.y).toBeCloseTo(red.bounds.y + step, 3);
  expect(copy?.fillColor?.toCSS(true)).toBe("#ff0000");
  expect(copy?.data.fx).toEqual({ blur: 2 });
  expect(e.selectedTop).toEqual([copy]);
  // One undo step takes it away again.
  e.undo();
  expect(e.root.children.length).toBe(before);
});

it("is ⌘D, and does nothing with nothing selected", () => {
  const e = open();
  e.clearSelection();
  const before = e.root.children.length;
  shortcutFor(e, "d", false, () => undefined)?.();
  expect(e.root.children.length).toBe(before);
  e.selectAll();
  shortcutFor(e, "d", false, () => undefined)?.();
  expect(e.root.children.length).toBe(before * 2);
});
