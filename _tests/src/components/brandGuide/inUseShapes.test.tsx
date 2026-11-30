import "../../../../src/index.css";
import "../../../../src/components/brandGuide/BrandGuide.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import type { GuideSlotId } from "../../../../config/guideSlots.js";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

const swatch = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#20808d"/></svg>')}`;
/** Shapes as they sit on the canvas: wide, tall, square, very wide. */
const sizes: [number, number][] = [
  [1584, 396],
  [1080, 1350],
  [800, 800],
  [1920, 1080],
];
const items = sizes.map(
  ([width, height], i) =>
    ({
      ...BLANK_ITEM,
      height,
      id: `p${i}`,
      imageUrl: swatch,
      kind: "reference",
      width,
      x: 0,
      y: 0,
      z: i,
    }) as BoardItem
);

vi.mock("../../../../src/services/portfolioService", async (original) => ({
  ...(await original<object>()),
  boardsApi: {
    // As the API may answer: the board without naming its own id. And one
    // board that is gone.
    get: (id: string) =>
      id === "gone"
        ? Promise.reject(new Error("Not found"))
        : Promise.resolve({ items, title: "Board" }),
  },
}));
const { InUseHub } = await import(
  "../../../../src/components/brandGuide/GuideImagery"
);

it("gives each card the shape its item has on the canvas", async () => {
  const host = document.createElement("div");
  host.className = "guide";
  host.style.cssText = "width:1200px";
  document.body.append(host);
  const doc = {
    ...EMPTY_KIT,
    guideSlots: [
      ...items.map((item, i) => ({
        boardId: "b",
        itemId: item.id,
        slot: `in-use-${i + 1}` as GuideSlotId,
      })),
      { boardId: "gone", itemId: "x", slot: "in-use-5" as GuideSlotId },
    ],
  };
  const root = createRoot(host);
  act(() => root.render(<InUseHub doc={doc} />));
  const cards = () => [
    ...host.querySelectorAll<HTMLElement>(".guide-reel__item"),
  ];
  await vi.waitFor(() => {
    const shapes = cards()
      .slice(0, sizes.length)
      .map((c) => c.offsetWidth / c.offsetHeight);
    for (const [i, [w, h]] of sizes.entries()) {
      expect(shapes[i]).toBeCloseTo(w / h, 1);
    }
  });
  act(() => root.unmount());
  host.remove();
});
