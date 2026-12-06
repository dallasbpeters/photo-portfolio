import "../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { PageEditor } from "../../../src/cms/PageEditor";
import { ConfirmProvider } from "../../../src/components/admin/ConfirmProvider";

/**
 * A canvas frame in a page follows its board: when the frame changed, the
 * editor draws it again and swaps the picture; when it did not, it is left.
 */

const frame = {
  body: "Poster",
  height: 100,
  id: "frame-1",
  kind: "frame",
  width: 100,
  x: 0,
  y: 0,
};

vi.mock("../../../src/services/portfolioService", async (real) => ({
  ...(await real<typeof import("../../../src/services/portfolioService")>()),
  boardsApi: {
    get: () => Promise.resolve({ id: "board-1", items: [frame], wires: [] }),
  },
}));

vi.mock("../../../src/cms/frameImage", () => ({
  drawFrameImage: () =>
    Promise.resolve({
      alt: "Poster",
      frameBoard: "board-1",
      frameId: "frame-1",
      frameKey: "new-key",
      src: "https://blob.example/redrawn.png",
    }),
}));

const pageWith = (frameKey: string) => ({
  content: [
    {
      attrs: {
        alt: "Poster",
        frameBoard: "board-1",
        frameId: "frame-1",
        frameKey,
        src: "https://blob.example/old.png",
      },
      type: "image",
    },
  ],
  type: "doc",
});

const mount = async (value: object) => {
  const seen: { doc: unknown } = { doc: null };
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => {
    root.render(
      <ConfirmProvider>
        <PageEditor
          onChange={(next) => {
            seen.doc = next;
          }}
          value={value}
        />
      </ConfirmProvider>
    );
  });
  const unmount = async () => {
    await act(() => root.unmount());
    host.remove();
  };
  return { host, seen, unmount };
};

it("draws a changed frame again and swaps its picture", async () => {
  const { seen, unmount } = await mount(pageWith("old-key"));
  await vi.waitFor(() =>
    expect(JSON.stringify(seen.doc)).toContain("redrawn.png")
  );
  expect(JSON.stringify(seen.doc)).toContain('"frameKey":"new-key"');
  await unmount();
});

it("leaves a frame alone when it has not changed", async () => {
  const { frameKeyOf } = await import("../../../src/boards/io/frameRenderKey");
  const current = frameKeyOf(frame as never, [frame as never]);
  const { host, seen, unmount } = await mount(pageWith(current));
  await new Promise((done) => setTimeout(done, 300));
  expect(seen.doc).toBeNull();
  expect(host.querySelector("img")?.getAttribute("src")).toContain("old.png");
  await unmount();
});
