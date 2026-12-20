import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../../../../src/hooks/usePhotos", () => ({
  usePhotos: () => ({ isLoading: false, photos: [] }),
}));

const searchPage = vi.fn(async () => ({
  hasMore: false,
  results: [
    {
      altText: "A mountain",
      creditName: "Ana",
      creditUrl: "https://unsplash.com/@ana",
      downloadLocation: "https://api.unsplash.com/photos/u1/download",
      id: "u1",
      imageUrl: "https://images.unsplash.com/u1?w=1080",
      thumbUrl: "https://images.unsplash.com/u1?w=400",
    },
  ],
}));
const trackDownload = vi.fn();

vi.mock("../../../../src/services/portfolioService", async (orig) => ({
  ...(await orig<object>()),
  unsplashApi: { search: vi.fn(), searchPage, trackDownload },
}));

// The shelf also lists pictures made in this browser, kept in localStorage,
// which other test files write to as they run alongside this one. Here the
// shelf is the board's pictures alone, so a picture another file just made
// can't add a "This board" tab or a tile.
vi.mock("../../../../src/boards/studio/imageShelf", async (orig) => {
  const real =
    await orig<typeof import("../../../../src/boards/studio/imageShelf")>();
  const { useContext } = await import("react");
  return {
    ...real,
    useImageShelf: () => [...useContext(real.BoardImagesContext)],
  };
});

const { BrandImagePicker } = await import(
  "../../../../src/components/admin/BrandImagePicker"
);

let host: HTMLDivElement | null = null;
let root: Root | null = null;

// Pictures another test file made stay in this browser's storage, and the
// picker lists them: one more tile, and a This board tab away from a board.
beforeEach(() => {
  localStorage.removeItem("studio:made-images");
  localStorage.removeItem("studio:hidden-images");
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  host = null;
  root = null;
});

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

it("searches Unsplash and adds the photo from Unsplash's own address", async () => {
  const onAdd = vi.fn();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <BrandImagePicker collectionId={null} onAdd={onAdd} taken={new Set()} />
    )
  );
  const tab = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "Unsplash"
  );
  act(() => tab?.click());
  const input = host.querySelector<HTMLInputElement>(
    'input[aria-label="Search Unsplash"]'
  );
  if (!input) {
    throw new Error("no search box");
  }
  act(() => {
    const set = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set;
    set?.call(input, "mountain");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.form?.requestSubmit());
  await settle();
  expect(searchPage).toHaveBeenCalledWith("mountain", 1);
  const photo = host.querySelector<HTMLButtonElement>(
    'button[aria-label="Photo by Ana on Unsplash"]'
  );
  act(() => photo?.click());
  await settle();
  expect(onAdd).toHaveBeenCalledWith("https://images.unsplash.com/u1?w=1080");
  expect(trackDownload).toHaveBeenCalledWith(
    "https://api.unsplash.com/photos/u1/download"
  );
});

it("offers the Studio's picture tools, Background Studio first", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <BrandImagePicker collectionId={null} onAdd={vi.fn()} taken={new Set()} />
    )
  );
  const tab = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "Studio"
  );
  act(() => tab?.click());
  await settle();
  const tools = [
    ...host.querySelectorAll<HTMLButtonElement>(".studio-image-pick__tool"),
  ];
  expect(tools[0]?.textContent).toBe("Background Studio");
  expect(tools[0]?.getAttribute("aria-pressed")).toBe("true");
  expect(tools.length).toBeGreaterThan(10);
  expect(
    host.querySelector('button[aria-label="Use this image"]')
  ).not.toBeNull();
});

it("offers the board's pictures in a This board tab", async () => {
  const { BoardImagesContext } = await import(
    "../../../../src/boards/studio/imageShelf"
  );
  const onAdd = vi.fn();
  const pictures = [
    "https://blob.example.com/boards/a.png",
    "https://blob.example.com/boards/b.png",
  ];
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <BoardImagesContext.Provider value={pictures}>
        <BrandImagePicker collectionId={null} onAdd={onAdd} taken={new Set()} />
      </BoardImagesContext.Provider>
    )
  );
  const tab = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "This board"
  );
  act(() => tab?.click());
  await settle();
  const tiles = host.querySelectorAll<HTMLImageElement>(
    ".brand-images__picker img"
  );
  expect(tiles.length).toBe(2);
  act(() => tiles[1]?.closest("button")?.click());
  await settle();
  expect(onAdd).toHaveBeenCalledWith(pictures[1]);
});

it("has no This board tab away from a board", () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <BrandImagePicker collectionId={null} onAdd={vi.fn()} taken={new Set()} />
    )
  );
  const labels = [...host.querySelectorAll("button")].map((b) => b.textContent);
  expect(labels).not.toContain("This board");
});
