import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { DeliverableDownload } from "../../../../src/components/client/DeliverableDownload";

const saved = vi.hoisted(() => vi.fn());
vi.mock("../../../../src/boards/studio/render", () => ({ saveBlob: saved }));
vi.mock("../../../../src/components/brandGuide/guidePages", () => ({
  guidePdf: vi.fn(async () => new Blob(["%PDF"], { type: "application/pdf" })),
}));
vi.mock("../../../../src/boards/io/frameRender", () => ({
  renderFrameAt: vi.fn(async () => new Blob(["png"], { type: "image/png" })),
}));

const show = (one: unknown) => {
  const host = document.createElement("div");
  document.body.append(host);
  act(() =>
    createRoot(host).render(<DeliverableDownload one={one as never} />)
  );
  return host;
};

it("downloads a frame as a PDF and a PNG", async () => {
  const frame = {
    height: 1100,
    id: "f",
    kind: "frame",
    width: 850,
    x: 0,
    y: 0,
  };
  const host = show({
    boardId: "b",
    item: frame,
    itemId: "f",
    items: [frame],
    label: "Letterhead",
  });
  const [pdf, png] = host.querySelectorAll("button");
  // Each file is made after a lazy import, which can take longer than a
  // fixed pause in the browser runner; the buttons stay disabled until the
  // first file is saved, so wait for it before pressing the second.
  await act(async () => {
    pdf?.click();
    await vi.waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
  });
  await vi.waitFor(() => expect(png?.disabled).toBe(false));
  await act(async () => {
    png?.click();
    await vi.waitFor(() => expect(saved).toHaveBeenCalledTimes(2));
  });
  expect(saved.mock.calls.map((call) => call[1])).toEqual([
    "Letterhead.pdf",
    "Letterhead.png",
  ]);
});

it("links a picture to its own file", () => {
  const host = show({
    boardId: "b",
    item: {
      height: 10,
      id: "p",
      imageUrl: "https://x.public.blob.vercel-storage.com/a.png",
      kind: "reference",
      width: 10,
    },
    itemId: "p",
    items: [],
    label: "Poster",
  });
  expect(host.querySelector("a")?.getAttribute("href")).toBe(
    "https://x.public.blob.vercel-storage.com/a.png?download=1"
  );
});
