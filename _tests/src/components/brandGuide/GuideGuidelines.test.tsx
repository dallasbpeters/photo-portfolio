import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import "../../../../src/index.css";
import "../../../../src/components/brandGuide/BrandGuide.css";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BrandKit } from "../../../../src/services/brandKitService";
import type { BoardItem } from "../../../../src/types";

const frame = {
  ...BLANK_ITEM,
  body: "Guidelines cover",
  height: 900,
  id: "f1",
  kind: "frame",
  width: 1600,
  x: 0,
  y: 0,
  z: 0,
} as BoardItem;
const words = {
  ...BLANK_ITEM,
  body: "The **brand** book",
  fontSize: 80,
  height: 200,
  id: "t1",
  kind: "text",
  width: 1000,
  x: 100,
  y: 100,
  z: 1,
} as BoardItem;

vi.mock(
  "../../../../src/services/portfolioService",
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    boardsApi: {
      get: (id: string) =>
        Promise.resolve({ id, items: [frame, words], title: "Guide" }),
    },
  })
);

const { GuideGuidelines } = await import(
  "../../../../src/components/brandGuide/GuideGuidelines"
);
const { pointsOf, themeFor } = await import(
  "../../../../src/components/brandGuide/guidePages"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const palette = [
  { name: "Ink", role: "ink", value: "#d6d6d6" },
  { name: "Background", role: "background", value: "#101010" },
];

const kitWith = (guidelinePages: { boardId: string; frameId: string }[]) =>
  ({
    id: "k1",
    name: "dallaspeters.com",
    resolvedDoc: { ...EMPTY_KIT, guidelinePages, palette },
    updatedAt: "2026-11-25",
    version: 1,
  }) as unknown as BrandKit;

const mount = (kit: BrandKit) => {
  const host = document.createElement("div");
  document.body.append(host);
  act(() =>
    createRoot(host).render(
      <MemoryRouter>
        <GuideGuidelines kit={kit} />
      </MemoryRouter>
    )
  );
  return host;
};

it("reads a dark kit as dark", () => {
  expect(themeFor(kitWith([]))).toBe("dark");
});

it("shows nothing when the kit has no pages: the guide's bar makes them", () => {
  const host = mount(kitWith([]));
  expect(host.querySelector(".guide-guidelines")).toBeNull();
  expect(host.textContent).toBe("");
  host.remove();
});

it("shows nothing when the pages it lists are gone from their board", async () => {
  const host = mount(kitWith([{ boardId: "b1", frameId: "gone" }]));
  // Loading, then nothing once the board says the frame isn't there.
  await expect.poll(() => host.textContent).toBe("");
  expect(host.querySelector(".guide-guidelines")).toBeNull();
  host.remove();
});

it("shows each page live from its frame, as HTML, not a picture", async () => {
  const host = mount(kitWith([{ boardId: "b1", frameId: "f1" }]));
  await expect
    .poll(() => host.querySelector(".guide-guidelines__live .present__layer"))
    .not.toBeNull();
  // The words are text on the page, their bold a real <strong>.
  expect(
    host.querySelector(".guide-guidelines__live strong")?.textContent
  ).toBe("brand");
  expect(host.querySelector(".guide-guidelines__live img")).toBeNull();
  host.remove();
});

it("prints the print files at their paper size, pages at 96 dpi", () => {
  expect(pointsOf({ ...frame, height: 600, width: 1050 })).toEqual({
    height: 144,
    width: 252,
  });
  expect(pointsOf({ ...frame, height: 3300, width: 2550 })).toEqual({
    height: 792,
    width: 612,
  });
  expect(pointsOf(frame)).toEqual({ height: 675, width: 1200 });
});
