import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { CollectionsTab } from "../../../../src/components/admin/CollectionsTab";

const PIC = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>')}`;

const api = vi.hoisted(() => ({
  remove: vi.fn(() => Promise.resolve()),
  removeItem: vi.fn(() => Promise.resolve()),
}));

vi.mock("../../../../src/hooks/useCollections", () => ({
  useCollections: () => ({
    collections: [{ id: "c1", itemCount: 2, name: "Moodboard" }],
    isLoading: false,
    refresh: () => Promise.resolve(),
  }),
}));

vi.mock("../../../../src/services/libraryService", () => ({
  collectionsApi: {
    get: () =>
      Promise.resolve({
        id: "c1",
        items: [
          {
            alt: "Amber poster",
            id: "i1",
            kind: "image",
            title: null,
            url: PIC,
          },
          { alt: null, id: "i2", kind: "video", title: null, url: PIC },
        ],
        name: "Moodboard",
      }),
    remove: api.remove,
    removeItem: api.removeItem,
  },
}));

it("puts a collection's picture on the board, leaving its videos out", async () => {
  const onAdd = vi.fn();
  const box = document.createElement("div");
  document.body.append(box);
  const root = createRoot(box);
  await act(async () => {
    root.render(<CollectionsTab onAdd={onAdd} />);
    await Promise.resolve();
  });
  await act(() => Promise.resolve());
  const tiles = box.querySelectorAll("button[title]");
  expect(tiles).toHaveLength(1);
  (tiles[0] as HTMLButtonElement).click();
  expect(onAdd).toHaveBeenCalledWith(
    expect.objectContaining({ altText: "Amber poster", imageUrl: PIC })
  );
  act(() => root.unmount());
  box.remove();
});

const mount = async () => {
  const box = document.createElement("div");
  document.body.append(box);
  const root = createRoot(box);
  await act(async () => {
    root.render(<CollectionsTab onAdd={vi.fn()} />);
    await Promise.resolve();
  });
  await act(() => Promise.resolve());
  return {
    box,
    done: () => {
      act(() => root.unmount());
      box.remove();
    },
  };
};

it("takes a picture out of the collection, keeping the rest", async () => {
  const { box, done } = await mount();
  const out = box.querySelector<HTMLButtonElement>(
    'button[aria-label="Take out of this collection"]'
  );
  await act(async () => {
    out?.click();
    await Promise.resolve();
  });
  await act(() => Promise.resolve());
  expect(api.removeItem).toHaveBeenCalledWith("c1", "i1");
  expect(box.querySelectorAll("img")).toHaveLength(0);
  done();
});

it("deletes the chosen collection once it is confirmed", async () => {
  const { box, done } = await mount();
  const del = [...box.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Delete")
  );
  await act(async () => {
    del?.click();
    await Promise.resolve();
  });
  await act(() => Promise.resolve());
  expect(api.remove).toHaveBeenCalledWith("c1");
  done();
});
