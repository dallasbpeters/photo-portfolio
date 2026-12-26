import "../../../components/client/DeckFill.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SWRConfig } from "swr";
import { afterEach, expect, it, vi } from "vitest";
import { DeckThumb } from "../../../components/client/CanvasDesigns";
import { clientBrandsApi } from "../../../services/clientBrandsApi";
import type { BoardItem } from "../../../types";

/**
 * A card made in the client area is one design holding its front and its
 * back. Its tile shows the front, and the back slides in on hover.
 */

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  vi.restoreAllMocks();
});

const frame = (id: string, x: number, body: string): BoardItem =>
  ({ body, height: 600, id, kind: "frame", width: 1050, x, y: 0 }) as BoardItem;

const words = (id: string, x: number, body: string): BoardItem =>
  ({ body, height: 40, id, kind: "text", width: 300, x, y: 100 }) as BoardItem;

const mount = async (card: boolean) => {
  vi.spyOn(clientBrandsApi, "deck").mockResolvedValue({
    items: [
      frame("f", 0, "Card · Front"),
      frame("b", 1100, "Card · Back"),
      words("fw", 100, "Ada Lovelace"),
      words("bw", 1200, "acme.com"),
    ],
  } as never);
  host = document.createElement("div");
  host.innerHTML = '<ul><li class="stationery-tile"></li></ul>';
  document.body.append(host);
  root = createRoot(host.querySelector("li") as HTMLElement);
  await act(async () => {
    root?.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <DeckThumb card={card} deckId="d1" />
      </SWRConfig>
    );
    await new Promise((done) => setTimeout(done, 30));
  });
};

it("draws a card's back, hidden beside its front", async () => {
  await mount(true);
  const back = host?.querySelector<HTMLElement>(".card-sides__back");
  expect(back?.querySelector(".deck-fill__thumb")).toBeTruthy();
  const tile = host?.querySelector(".card-sides") as HTMLElement;
  // Off to the right, clipped by the tile, until the tile is hovered.
  expect(back?.getBoundingClientRect().left).toBeGreaterThanOrEqual(
    tile.getBoundingClientRect().right - 1
  );
});

it("shows only the first side of a design that is not a card", async () => {
  await mount(false);
  expect(host?.querySelector(".card-sides")).toBeNull();
  expect(host?.querySelectorAll(".deck-fill__thumb")).toHaveLength(1);
});
