import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { LibraryAsset } from "../../../../config/assetLibrary";
import { LibraryShare } from "../../../../src/components/admin/LibraryShare";

/** Library files shared with a client: put in a collection, then shared. */

const added: string[] = [];
vi.mock("../../../../src/services/libraryService", () => ({
  collectionsApi: {
    addItem: (_id: string, item: { url: string }) => {
      added.push(item.url);
      return Promise.resolve({});
    },
    create: (name: string) => Promise.resolve({ id: "c1", name }),
    get: () => Promise.resolve({ id: "c1", items: [], name: "Acme" }),
  },
}));
vi.mock("../../../../src/components/admin/GalleryLinks", () => ({
  GalleryLinks: () => <p>gallery links</p>,
}));
vi.mock("../../../../src/components/admin/CollectionClients", () => ({
  CollectionClients: () => <p>client sign-ins</p>,
}));

const asset = (url: string) =>
  ({ places: [], tags: [], title: url, url }) as unknown as LibraryAsset;

it("puts the chosen files in a new collection, then offers both ways to share", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const shared = vi.fn();
  await act(() =>
    root.render(
      <LibraryShare
        assets={[
          asset("https://x/a.jpg"),
          asset("https://x/b.jpg"),
          asset("https://x/c.jpg"),
        ]}
        collections={[]}
        onClose={() => undefined}
        onShared={shared}
        open
        selected={new Set(["https://x/a.jpg", "https://x/c.jpg"])}
      />
    )
  );
  const next = [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Next")
  );
  await act(() => next?.click());
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain("gallery links")
  );
  expect(added).toEqual(["https://x/a.jpg", "https://x/c.jpg"]);
  expect(document.body.textContent).toContain("client sign-ins");
  expect(shared).toHaveBeenCalled();
  await act(() => root.unmount());
  host.remove();
});
