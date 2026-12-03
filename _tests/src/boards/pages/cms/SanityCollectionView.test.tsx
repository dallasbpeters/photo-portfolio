import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { CmsCollectionView } from "../../../../../src/boards/pages/cms/CmsCollectionView";
import type { SiteCmsValue } from "../../../../../src/boards/pages/cms/SiteCms";

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

const cms: SiteCmsValue = {
  content: {
    collections: [
      {
        editUrl: "https://example.sanity.studio/structure/post",
        fields: [{ id: "coverImage", name: "Cover image", type: "image" }],
        id: "sanity:post",
        name: "Posts",
        slug: "posts",
      },
    ],
    items: [
      {
        collectionId: "sanity:post",
        editUrl: "https://example.sanity.studio/intent/edit/id=p1;type=post",
        id: "p1",
        slug: "hello",
        sortOrder: 0,
        status: "published",
        title: "Hello",
        values: {},
      },
    ],
  },
  deleteCollection: vi.fn(),
  deleteItem: vi.fn(),
  error: null,
  saveCollection: vi.fn(),
  saveItem: vi.fn(),
};

it("shows a Sanity collection read-only, with links to edit it in the Studio", () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root?.render(
      <CmsCollectionView
        cms={cms}
        collectionId="sanity:post"
        onClose={() => undefined}
      />
    )
  );
  const text = container.textContent ?? "";
  expect(text).toContain("Cover image");
  expect(text).not.toContain("New item");
  expect(text).not.toContain("Delete collection");
  const links = [...container.querySelectorAll("a")].map((a) => a.href);
  expect(links).toEqual([
    "https://example.sanity.studio/structure/post",
    "https://example.sanity.studio/intent/edit/id=p1;type=post",
  ]);
});
