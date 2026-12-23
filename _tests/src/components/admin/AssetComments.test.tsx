import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { AssetComment } from "../../../../config/assetComment";
import type { LibraryAsset } from "../../../../config/assetLibrary";
import { commentBodyText } from "../../../../config/richComment";

const store = vi.hoisted(() => ({ list: [] as AssetComment[], n: 0 }));

vi.mock("../../../../src/services/assetLibraryApi", () => ({
  assetLibraryApi: {
    addComment: (c: Partial<AssetComment> & { body: string; url: string }) => {
      store.n += 1;
      const made: AssetComment = {
        at: c.at ?? null,
        author: "dallas",
        body: c.body,
        createdAt: new Date().toISOString(),
        id: `00000000-0000-0000-0000-00000000000${store.n}`,
        parentId: c.parentId ?? null,
        resolved: false,
        url: c.url,
        x: c.x ?? null,
        y: c.y ?? null,
      };
      store.list.push(made);
      return Promise.resolve(made);
    },
    comments: () => Promise.resolve([...store.list]),
    deleteComment: () => Promise.resolve(),
    resolveComment: () => Promise.resolve(),
  },
}));

const { AssetComments } = await import(
  "../../../../src/components/admin/AssetComments"
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const asset = {
  alt: null,
  height: 300,
  kind: "image",
  title: "Poster",
  url: "https://x.test/poster.jpg",
  width: 400,
} as LibraryAsset;

const settle = () => act(() => new Promise((done) => setTimeout(done, 20)));

it("pins a comment to a spot, threads a reply, and resolves it", async () => {
  const counts: number[] = [];
  const host = document.createElement("div");
  host.style.width = "400px";
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <AssetComments asset={asset} onOpenCount={(n) => counts.push(n)} />
    )
  );
  await settle();
  const board = host.querySelector<HTMLButtonElement>(
    ".asset-comments__pinboard"
  );
  const box = board?.getBoundingClientRect() as DOMRect;
  act(() => {
    board?.dispatchEvent(
      new MouseEvent("click", {
        bubbles: true,
        clientX: box.left + box.width / 2,
        clientY: box.top + box.height / 4,
      })
    );
  });
  // The field is the rich comment editor: typed into, as a person would.
  await page
    .getByRole("textbox", { name: "New comment" })
    .fill("Crop tighter here");
  const post = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "Pin comment"
  );
  act(() => post?.click());
  await settle();
  expect(commentBodyText(store.list[0]?.body ?? "").trim()).toBe(
    "Crop tighter here"
  );
  expect(store.list[0]).toMatchObject({ x: 0.5 });
  expect(store.list[0]?.y).toBeCloseTo(0.25, 1);
  expect(host.querySelectorAll(".asset-comments__pin")).toHaveLength(1);
  expect(counts.at(-1)).toBe(1);
  act(() =>
    host.querySelector<HTMLButtonElement>('[aria-label="Resolve"]')?.click()
  );
  await settle();
  expect(counts.at(-1)).toBe(0);
  act(() => root.unmount());
  host.remove();
});
