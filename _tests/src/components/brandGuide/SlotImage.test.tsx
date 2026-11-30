import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

/** A filtered picture in a guide slot shows with its filter, as on the board. */

const flatten = vi.fn(() =>
  Promise.resolve(new Blob(["x"], { type: "image/png" }))
);
// WebGL renders, which this headless browser can't draw.
vi.mock("../../../../src/boards/filters/filterRender", () => ({
  flattenFilter: () => flatten(),
}));

const { SlotImage } = await import(
  "../../../../src/components/brandGuide/SlotImage"
);

const URL_ = "https://example.com/a.jpg";
const item = (config: BoardItem["config"]): BoardItem =>
  ({
    ...BLANK_ITEM,
    config,
    height: 30,
    id: "p",
    imageUrl: URL_,
    kind: "reference",
    width: 40,
    x: 0,
    y: 0,
    z: 1,
  }) as BoardItem;

const srcOf = async (of: BoardItem) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => root.render(<SlotImage item={of} url={URL_} />));
  await act(() => new Promise((r) => setTimeout(r, 50)));
  const src = host.querySelector("img")?.getAttribute("src") ?? "";
  await act(() => root.unmount());
  host.remove();
  return src;
};

it("shows a filtered picture with its filter drawn in", async () => {
  const src = await srcOf(item({ filter: { id: "newsprint", values: {} } }));
  expect(src.startsWith("blob:")).toBe(true);
});

it("shows a picture with no filter as it is", async () => {
  flatten.mockClear();
  expect(await srcOf(item(null))).toBe(URL_);
  expect(flatten).not.toHaveBeenCalled();
});
