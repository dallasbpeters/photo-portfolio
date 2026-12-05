import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import type { LibraryAsset } from "../../../../config/assetLibrary";
import { AssetBoard } from "../../../../src/components/admin/AssetBoard";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const asset = (url: string, status: LibraryAsset["status"]): LibraryAsset =>
  ({
    alt: null,
    colors: [],
    createdAt: "2026-12-01T00:00:00.000Z",
    description: null,
    height: 300,
    kind: "image",
    lqip: null,
    notes: null,
    places: [],
    rating: null,
    status,
    tags: [],
    title: url,
    updatedAt: null,
    url,
    versions: 1,
    width: 400,
  }) as LibraryAsset;

it("lays the library out by status, and moves a dropped card", () => {
  const moved: [string[], string][] = [];
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const assets = [
    asset("https://x.test/a.jpg", "draft"),
    asset("https://x.test/b.jpg", "draft"),
    asset("https://x.test/c.jpg", "approved"),
  ];
  act(() =>
    root.render(
      <AssetBoard
        assets={assets}
        onMove={(urls, status) => moved.push([urls, status])}
        onOpen={() => undefined}
        onToggle={() => undefined}
        openUrl={null}
        selected={new Set(["https://x.test/a.jpg", "https://x.test/b.jpg"])}
      />
    )
  );
  const columns = [
    ...host.querySelectorAll<HTMLElement>(".asset-board__column"),
  ];
  expect(columns.map((c) => c.getAttribute("aria-label"))).toEqual([
    "Draft: 2",
    "In review: 0",
    "Approved: 1",
    "Final: 0",
  ]);
  // Drag a selected card: every selected card goes with it.
  const data = new DataTransfer();
  const card = columns[0]?.querySelector(
    "button.asset-tile__open"
  ) as HTMLElement;
  act(() => {
    card.dispatchEvent(
      new DragEvent("dragstart", { bubbles: true, dataTransfer: data })
    );
  });
  const review = columns[1] as HTMLElement;
  act(() => {
    review.dispatchEvent(
      new DragEvent("dragover", {
        bubbles: true,
        cancelable: true,
        dataTransfer: data,
      })
    );
    review.dispatchEvent(
      new DragEvent("drop", {
        bubbles: true,
        cancelable: true,
        dataTransfer: data,
      })
    );
  });
  expect(moved).toEqual([
    [["https://x.test/a.jpg", "https://x.test/b.jpg"], "review"],
  ]);
  act(() => root.unmount());
  host.remove();
});
