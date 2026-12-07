import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

/** The image picker reaches the Library's collections. */

const COLLECTIONS = [
  { id: "c1", itemCount: 1, name: "Moodboard" },
  { id: "c2", itemCount: 2, name: "Shoot" },
];
const ITEMS: Record<string, unknown[]> = {
  c1: [
    { id: "i1", kind: "image", title: "Sky", url: "https://x.test/sky.jpg" },
  ],
  c2: [
    { id: "i2", kind: "image", title: "Face", url: "https://x.test/face.jpg" },
    { id: "i3", kind: "video", title: "Clip", url: "https://x.test/clip.mp4" },
  ],
};

vi.mock("../../../../src/services/libraryService", () => ({
  collectionsApi: {
    get: (id: string) => Promise.resolve({ id, items: ITEMS[id] }),
    list: () => Promise.resolve(COLLECTIONS),
  },
}));
vi.mock("../../../../src/hooks/usePhotos", () => ({
  usePhotos: () => ({ isLoading: false, photos: [] }),
}));

const { BrandImagePicker } = await import(
  "../../../../src/components/admin/BrandImagePicker"
);

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

const button = (host: HTMLElement, text: string) =>
  [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.startsWith(text)
  );

it("picks a picture from a collection", async () => {
  const onAdd = vi.fn();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <BrandImagePicker collectionId={null} onAdd={onAdd} taken={new Set()} />
    )
  );
  act(() => button(host, "Collections")?.click());
  await settle();
  await settle();
  // The first collection opens on its own.
  expect(host.querySelectorAll(".brand-images__grid img")).toHaveLength(1);
  act(() => button(host, "Shoot")?.click());
  await settle();
  await settle();
  // Pictures only: the video is left out.
  const tiles = host.querySelectorAll(".brand-images__grid button");
  expect(tiles).toHaveLength(1);
  act(() => (tiles[0] as HTMLButtonElement).click());
  await settle();
  expect(onAdd).toHaveBeenCalledWith("https://x.test/face.jpg");
  act(() => root.unmount());
  host.remove();
});
