import "../../../../src/index.css";
import "../../../../src/components/brandGuide/BrandGuide.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import type { GuideSlotId } from "../../../../config/guideSlots.js";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

const swatch = (color: string, w: number, h: number) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${color}"/></svg>`
  )}`;
const pics: BoardItem[] = [
  ["#20808d", 1600, 900, "Event card"],
  ["#121516", 800, 1000, "Badge"],
  ["#e2b65c", 1000, 1000, "Tote"],
  ["#1e3dff", 1200, 800, "Poster"],
].map(
  ([color, w, h, name], i) =>
    ({
      ...BLANK_ITEM,
      body: name,
      height: h,
      id: `p${i}`,
      imageUrl: swatch(color as string, w as number, h as number),
      kind: "reference",
      width: w,
      x: 0,
      y: 0,
      z: i,
    }) as BoardItem
);

vi.mock(
  "../../../../src/services/portfolioService",
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    boardsApi: {
      get: (id: string) => Promise.resolve({ id, items: pics, title: "B" }),
    },
  })
);
const { InUseHub } = await import(
  "../../../../src/components/brandGuide/GuideImagery"
);

it("moves through the pieces sideways, says which is in view, opens one large", async () => {
  // Reduced motion: Next jumps rather than glides, so the count is read where
  // the reel lands, not mid-scroll in a background tab that barely animates.
  const realMatchMedia = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    addEventListener: () => undefined,
    addListener: () => undefined,
    dispatchEvent: () => false,
    matches: query.includes("prefers-reduced-motion: reduce"),
    media: query,
    onchange: null,
    removeEventListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  onTestFinished(() => {
    window.matchMedia = realMatchMedia;
  });
  await page.viewport(1100, 800);
  const host = document.createElement("div");
  host.className = "guide";
  host.style.cssText = "padding:24px;width:900px";
  document.body.append(host);
  const doc = {
    ...EMPTY_KIT,
    guideSlots: pics.map((p, i) => ({
      boardId: "b",
      itemId: p.id,
      slot: `in-use-${i + 1}` as GuideSlotId,
    })),
  };
  const root = createRoot(host);
  act(() => root.render(<InUseHub doc={doc} />));
  await vi.waitFor(() =>
    expect(host.querySelectorAll(".guide-reel__item img")).toHaveLength(4)
  );
  const track = host.querySelector(".guide-reel__track") as HTMLElement;
  // Wider than the page: it runs off the side.
  expect(track.scrollWidth).toBeGreaterThan(track.clientWidth);
  expect(host.querySelector(".guide-reel__count")?.textContent).toBe("01 / 04");
  await vi.waitFor(() =>
    expect(host.querySelector(".guide-reel__caption")?.textContent).toBe(
      "Event card"
    )
  );
  await userEvent.click(host.querySelector('[aria-label="Next"]') as Element);
  // A smooth scroll: it can take a while under load.
  await vi.waitFor(
    () =>
      expect(host.querySelector(".guide-reel__count")?.textContent).toBe(
        "02 / 04"
      ),
    { timeout: 5000 }
  );
  await userEvent.click(
    host.querySelector('[aria-label^="View larger"]') as Element
  );
  expect(host.querySelector(".guide-reel-large")).not.toBeNull();
  await userEvent.keyboard("{Escape}");
  expect(host.querySelector(".guide-reel-large")).toBeNull();
  act(() => root.unmount());
  host.remove();
});
