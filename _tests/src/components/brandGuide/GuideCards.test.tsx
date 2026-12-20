import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import type { BrandKit } from "../../../../src/services/brandKitService";

// The sides are drawn by the Studio and the canvas; here only who is drawn.
vi.mock("../../../../src/components/client/StationerySection", () => ({
  StationerySide: ({ side }: { side: string }) => <span>side:{side}</span>,
}));
vi.mock("../../../../src/components/client/CanvasDesigns", () => ({
  DeckSides: ({ deckId }: { deckId: string }) => <span>deck:{deckId}</span>,
}));

const { StationeryHub } = await import(
  "../../../../src/components/brandGuide/GuideImagery"
);

it("shows the deliverables' business cards, though no slot is filled", async () => {
  const kit = { id: "k1", name: "Test", resolvedDoc: EMPTY_KIT } as BrandKit;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <StationeryHub
        cards={{
          decks: [{ id: "d1", name: "Canvas card" }],
          designs: [
            {
              design: true,
              id: "s1",
              kind: "card",
              name: "Studio card",
              sides: {},
              updatedAt: "2026-12-20T00:00:00Z",
            },
          ],
        }}
        doc={EMPTY_KIT}
        kit={kit}
      />
    );
    await Promise.resolve();
  });
  const text = host.textContent ?? "";
  expect(host.querySelector("#stationery")).not.toBeNull();
  expect(text).toContain("Business cards");
  expect(text).toContain("Studio card");
  expect(text).toContain("side:business-card");
  expect(text).toContain("side:business-card-back");
  expect(text).toContain("Canvas card");
  expect(text).toContain("deck:d1");
  act(() => root.unmount());
  host.remove();
});
