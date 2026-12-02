import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { useMockupFramePicture } from "../../../../../src/boards/studio/mockup/useMockupFramePicture";
import { BLANK_ITEM } from "../../../../../src/components/admin/boardEditor/placement";
import type { BoardItem, BoardWire } from "../../../../../src/types";

const swatch = (color: string): string => {
  const canvas = document.createElement("canvas");
  canvas.width = 40;
  canvas.height = 40;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 40, 40);
  }
  return canvas.toDataURL("image/png");
};

const frame = {
  ...BLANK_ITEM,
  // An old stored render that must not be shown.
  config: { renderUrl: "https://example.com/old.png" },
  height: 200,
  id: "frame",
  kind: "frame",
  width: 200,
  x: 0,
  y: 0,
  z: 0,
} as BoardItem;
const photo = {
  ...BLANK_ITEM,
  height: 100,
  id: "photo",
  imageUrl: swatch("#ff0000"),
  kind: "photo",
  width: 100,
  x: 20,
  y: 20,
  z: 1,
} as BoardItem;

/** Mounts the hook and returns what it gives, as it changes. */
const mount = (studio: string | null) => {
  const items = { current: [frame, photo] };
  const wires = { current: [] as BoardWire[] };
  const seen: { url: string | null } = { url: null };
  function Probe() {
    seen.url = useMockupFramePicture(studio, frame, items, wires);
    return null;
  }
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<Probe />));
  return { root, seen };
};

it("draws the selected frame fresh whichever tool the Studio opened on", async () => {
  // Opened on another tool; the mockups are picked inside the panel after.
  const { root, seen } = mount("pattern-studio");
  const started = Date.now();
  while (seen.url === null && Date.now() - started < 10_000) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  }
  expect(seen.url?.startsWith("blob:")).toBe(true);
  act(() => root.unmount());
});

it("draws nothing while the Studio is closed", async () => {
  const { root, seen } = mount(null);
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
  expect(seen.url).toBeNull();
  act(() => root.unmount());
});
