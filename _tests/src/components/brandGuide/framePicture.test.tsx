import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import { FramePicture } from "../../../../src/components/brandGuide/GuideSocialPosts";
import type { BoardItem } from "../../../../src/types";

const frame = {
  ...BLANK_ITEM,
  body: "Instagram · Post · square · 1080×1080",
  height: 540,
  id: "f",
  kind: "frame",
  width: 540,
  x: 0,
  y: 0,
  z: 0,
} as BoardItem;
const box = {
  ...BLANK_ITEM,
  config: {
    fill: "#ff5500",
    stroke: "#00000000",
    strokeWidth: 0,
    tool: "rect",
  },
  height: 200,
  id: "r",
  kind: "drawing",
  width: 200,
  x: 100,
  y: 100,
  z: 1,
} as BoardItem;

it("draws a frame for the guide at twice its size, so it stays sharp", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(<FramePicture boardId="b" frame={frame} items={[frame, box]} />)
  );
  const img = await vi.waitFor(
    () => {
      const found = host.querySelector("img");
      if (!found?.complete || found.naturalWidth === 0) {
        throw new Error("not drawn yet");
      }
      return found;
    },
    { timeout: 10_000 }
  );
  expect(img.naturalWidth).toBe(2160);
  act(() => root.unmount());
  host.remove();
});
