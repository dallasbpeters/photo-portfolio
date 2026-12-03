import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { BLANK_ITEM } from "../../../../../src/components/admin/boardEditor/placement";
import { useFrameDesign } from "../../../../../src/components/admin/boardEditor/useFrameDesign";
import type { BoardItem } from "../../../../../src/types";

const frame: BoardItem = {
  ...BLANK_ITEM,
  body: "Landing",
  config: { pageBuilder: true },
  height: 450,
  id: "landing",
  kind: "frame",
  width: 720,
  x: 0,
  y: 0,
  z: 0,
};
function Board() {
  const design = useFrameDesign([frame], vi.fn(), vi.fn());
  return (
    <>
      <button onClick={() => design.designFrame(frame.id)} type="button">
        Open page
      </button>
      {design.designer ? (
        <span>Page editor</span>
      ) : (
        <nav aria-label="Board actions" />
      )}
    </>
  );
}
it("exposes the board actions on entry and yields to an opened page editor", async () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  try {
    await act(() => root.render(<Board />));
    expect(host.querySelector('nav[aria-label="Board actions"]')).toBeTruthy();
    await act(() => host.querySelector("button")?.click());
    expect(host.querySelector("nav")).toBeNull();
    expect(host.textContent).toContain("Page editor");
  } finally {
    await act(() => root.unmount());
  }
});
