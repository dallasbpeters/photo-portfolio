import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FrameBrandSlides } from "../../../../src/boards/brand/FrameBrandSlides";
import type { BoardItem } from "../../../../src/types";

const sharing = vi.hoisted(() => ({
  decks: [] as { boardId: string; id: string; kind: string; name: string }[],
}));
const addDeck = vi.hoisted(() => vi.fn());

vi.mock("../../../../src/services/clientBrandsApi", () => ({
  brandSharingApi: {
    addDeck,
    load: () =>
      Promise.resolve({ clients: [], decks: sharing.decks, tools: null }),
  },
}));
vi.mock("../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => ({ kit: { id: "k1", name: "Acme" } }),
}));

const deckOf = (kind: string) => ({
  boardId: "b1",
  id: "d1",
  kind,
  name: "Deck",
});

let host: HTMLDivElement;
let root: Root;

const draw = async (kind = "frame") => {
  await act(async () => {
    root.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <MemoryRouter initialEntries={["/admin/boards/b1"]}>
          <Routes>
            <Route
              element={
                <FrameBrandSlides item={{ id: "f1", kind } as BoardItem} />
              }
              path="/admin/boards/:boardId"
            />
          </Routes>
        </MemoryRouter>
      </SWRConfig>
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  return host.querySelector("button");
};

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  sharing.decks = [];
  addDeck.mockReset();
  addDeck.mockImplementation(() =>
    Promise.resolve({ clients: [], decks: [deckOf("slides")], tools: null })
  );
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it("makes the canvas one of the brand's decks, and then says it is", async () => {
  const button = await draw();
  expect(button?.textContent).toBe("Add to brand slides");
  await act(async () => {
    button?.click();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  expect(addDeck).toHaveBeenCalledWith("k1", "b1");
  expect(host.querySelector("button")?.textContent).toBe("In brand slides");
  expect(host.querySelector("button")?.disabled).toBe(true);
});

it("leaves a card's canvas, and anything but a frame, alone", async () => {
  sharing.decks = [deckOf("card")];
  expect(await draw()).toBeNull();
  sharing.decks = [];
  expect(await draw("text")).toBeNull();
});
