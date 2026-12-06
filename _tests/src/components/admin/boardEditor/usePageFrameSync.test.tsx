import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { frameKeyOf } from "../../../../../src/boards/io/frameRenderKey";
import { usePageFrameSync } from "../../../../../src/components/admin/boardEditor/usePageFrameSync";
import type { BoardItem } from "../../../../../src/types";

/**
 * An open board brings the pages that show its frames up to date: a changed
 * frame is drawn again and the page saved; an unchanged one is left alone.
 */

const frame = {
  body: "Poster",
  height: 100,
  id: "frame-1",
  kind: "frame",
  width: 100,
  x: 0,
  y: 0,
} as unknown as BoardItem;

const saved: { slug: string; content: unknown; input: object }[] = [];
let pageContent: unknown = null;

vi.mock("../../../../../src/services/portfolioService", async (real) => ({
  ...(await real<
    typeof import("../../../../../src/services/portfolioService")
  >()),
  pagesApi: {
    get: () =>
      Promise.resolve({
        content: pageContent,
        icon: "Atom01Icon",
        order: 2,
        slug: "about",
        status: "published",
        title: "About",
      }),
    list: () => Promise.resolve([{ slug: "about", title: "About" }]),
    update: (slug: string, input: { content: unknown }) => {
      saved.push({ content: input.content, input, slug });
      return Promise.resolve({});
    },
  },
}));

vi.mock("../../../../../src/cms/frameImage", () => ({
  drawFrameImage: () =>
    Promise.resolve({
      alt: "Poster",
      frameBoard: "board-1",
      frameId: "frame-1",
      frameKey: "drawn-now",
      src: "https://blob.example/redrawn.png",
    }),
}));

const pageShowing = (attrs: Record<string, string>) => ({
  content: [{ attrs, type: "image" }],
  type: "doc",
});

function Board() {
  usePageFrameSync({ boardId: "board-1", items: [frame], wires: [] });
  return null;
}

const openBoard = async () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  await act(() => root.render(<Board />));
  return () => act(() => root.unmount());
};

it("draws a changed frame again and saves the page", async () => {
  saved.length = 0;
  pageContent = pageShowing({
    alt: "My caption",
    frameBoard: "board-1",
    frameId: "frame-1",
    frameKey: "old",
    src: "https://blob.example/old.png",
  });
  const close = await openBoard();
  await vi.waitFor(() => expect(saved).toHaveLength(1));
  const text = JSON.stringify(saved[0]?.content);
  expect(text).toContain("redrawn.png");
  expect(text).toContain("My caption");
  // Sent whole: the save resets any field left out.
  expect(saved[0]?.input).toMatchObject({
    icon: "Atom01Icon",
    order: 2,
    slug: "about",
    status: "published",
    title: "About",
  });
  await close();
});

it("marks and updates a frame picture put in before marking", async () => {
  saved.length = 0;
  pageContent = pageShowing({
    alt: "Poster",
    src: "https://blob.example/pages/frames/Poster-abc.png",
  });
  const close = await openBoard();
  await vi.waitFor(() => expect(saved).toHaveLength(1));
  expect(JSON.stringify(saved[0]?.content)).toContain('"frameId":"frame-1"');
  await close();
});

it("leaves a page alone when its frame has not changed", async () => {
  saved.length = 0;
  pageContent = pageShowing({
    alt: "Poster",
    frameBoard: "board-1",
    frameId: "frame-1",
    frameKey: frameKeyOf(frame, [frame]),
    src: "https://blob.example/old.png",
  });
  const close = await openBoard();
  await new Promise((done) => setTimeout(done, 300));
  expect(saved).toHaveLength(0);
  await close();
});
