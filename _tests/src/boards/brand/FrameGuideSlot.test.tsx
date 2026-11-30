import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../../config/brandKit";
import { ActiveBrandProvider } from "../../../../src/boards/brand/ActiveBrand";
import { FrameGuideSlot } from "../../../../src/boards/brand/FrameGuideSlot";
import type { BoardItem } from "../../../../src/types";

const BOARD_URL = /\/api\/boards\/(\w+)$/;

const guideSlots = [
  { boardId: "b1", itemId: "f1", slot: "in-use-1" },
  { boardId: "b1", itemId: "f2", slot: "in-use-2" },
  { boardId: "b2", itemId: "f9", slot: "cover" },
];
const doc = { ...EMPTY_KIT, guideSlots };
const kit = {
  createdAt: "",
  doc,
  id: "k1",
  inherited: [],
  name: "Viaskai",
  parentId: null,
  parentName: null,
  resolvedDoc: doc,
  updatedAt: "",
  version: 1,
  versionCount: 1,
  versionId: "v1",
};
const boards: Record<string, unknown> = {
  b1: {
    id: "b1",
    items: [
      { body: "Poster", id: "f1", kind: "frame" },
      { body: "Tote bag", id: "f2", kind: "frame" },
    ],
    title: "Mockups",
  },
  b2: {
    id: "b2",
    items: [{ body: "Hero", id: "f9", kind: "frame" }],
    title: "Cover art",
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = "";
});

it("says what fills each slot, and on which board", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      const board = BOARD_URL.exec(url)?.[1];
      if (board) {
        return Promise.resolve(Response.json(boards[board]));
      }
      return Promise.resolve(Response.json(url.endsWith("/k1") ? kit : [kit]));
    })
  );
  localStorage.setItem("board-brand:b1", "k1");
  const host = document.createElement("div");
  // As narrow as the button is on a frame's tool bar.
  host.style.width = "160px";
  document.body.append(host);
  act(() =>
    createRoot(host).render(
      <MemoryRouter initialEntries={["/boards/b1"]}>
        <ActiveBrandProvider boardId="b1">
          <Routes>
            <Route
              element={
                <FrameGuideSlot
                  item={
                    {
                      body: "Poster",
                      id: "f1",
                      kind: "frame",
                    } as unknown as BoardItem
                  }
                />
              }
              path="/boards/:boardId"
            />
          </Routes>
        </ActiveBrandProvider>
      </MemoryRouter>
    )
  );
  const trigger = await vi.waitFor(() => {
    const t = host.querySelector<HTMLElement>(
      '[aria-label="Place in the brand guide"]'
    );
    expect(t?.textContent).toContain("Guide: In use 1");
    return t as HTMLElement;
  });
  act(() => trigger.click());
  const text = (slot: string) =>
    [...document.querySelectorAll(".guide-slot__row")]
      .find((r) => r.querySelector(".guide-slot__name")?.textContent === slot)
      ?.querySelector(".guide-slot__fill")?.textContent;
  await vi.waitFor(() => {
    expect(text("Cover")).toBe("Hero · Cover art");
    expect(text("In use 2")).toBe("Tote bag");
  });
  expect(text("In use 1")).toBe("This one · remove");
  expect(text("In use 3")).toBe("Empty");
  // Every row's words are inside the menu, not cut off past its right edge.
  const menu = document
    .querySelector('[data-slot="select-content"]')
    ?.getBoundingClientRect();
  for (const fill of document.querySelectorAll(".guide-slot__fill")) {
    const box = fill.getBoundingClientRect();
    expect(box.width).toBeGreaterThan(0);
    expect(box.right).toBeLessThanOrEqual((menu?.right ?? 0) + 0.5);
  }
  expect(document.body.textContent).toContain("Stationery");
});
