import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { CollectionPicks } from "../../../../boards/creative/components/CollectionPicks";

vi.mock("../../../../hooks/useCollections", () => ({
  useCollections: () => ({
    collections: [
      { id: "lib", name: "Brand library" },
      { id: "c1", name: "Portraits" },
      { id: "c2", name: "Textures" },
    ],
    error: null,
    isLoading: false,
    refresh: async () => undefined,
  }),
}));

vi.mock("../../../../hooks/useCollectionImages", () => ({
  useCollectionImages: (id: string | null) => ({
    images: id
      ? [
          {
            id: `${id}-1`,
            kind: "image",
            title: `${id} photo`,
            url: `https://x.test/${id}.jpg`,
          },
        ]
      : [],
    isLoading: false,
  }),
}));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("lists the other collections and picks a picture from the chosen one", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const picked: string[] = [];
  await act(() =>
    root.render(
      <CollectionPicks
        libraryId="lib"
        onPick={(url) => picked.push(url)}
        value=""
      />
    )
  );
  await expect
    .element(page.getByRole("button", { name: "Brand library" }))
    .not.toBeInTheDocument();
  await page.getByRole("button", { name: "Textures" }).click();
  await page.getByRole("button", { name: "c2 photo" }).click();
  expect(picked).toEqual(["https://x.test/c2.jpg"]);
  await act(() => root.unmount());
  host.remove();
});
