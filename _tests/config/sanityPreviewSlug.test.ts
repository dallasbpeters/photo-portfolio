import { expect, it } from "vitest";
import { pageForSlug, previewSlugOf } from "../../config/sanityPreviewSlug.js";
import { previewSlugOf as studioSlugOf } from "../../studio/previewSlug.js";

it("names a page by its slug, or its title when it has none, as the Studio does", () => {
  const cases = [
    { slug: "about", title: "About us" },
    { slug: "", title: "Home Page" },
    { slug: "", title: "Café & Bar!" },
    { slug: "", title: "" },
    {},
  ];
  for (const doc of cases) {
    expect(previewSlugOf(doc)).toBe(studioSlugOf(doc));
  }
  expect(previewSlugOf({ slug: "about", title: "x" })).toBe("about");
  expect(previewSlugOf({ slug: "", title: "Home Page" })).toBe("home-page");
  expect(previewSlugOf({})).toBe("page");
});

it("finds the page a short address names, the latest edited when two share it", () => {
  const docs = [
    { _updatedAt: "2026-01-01", boardId: "a", frameId: "1", slug: "about" },
    { _updatedAt: "2026-02-01", boardId: "b", frameId: "2", slug: "about" },
    { boardId: "c", frameId: "3", slug: "", title: "Home Page" },
  ];
  expect(pageForSlug(docs, "about")?.boardId).toBe("b");
  expect(pageForSlug(docs, "home-page")?.boardId).toBe("c");
  expect(pageForSlug(docs, "nope")).toBeNull();
});

it("opens the home page at /sanity-preview/home", () => {
  const docs = [
    {
      boardId: "a",
      frameId: "1",
      home: true,
      slug: "viaskai",
      title: "Home Page",
    },
    { boardId: "a", frameId: "2", slug: "terms", title: "Terms" },
  ];
  expect(pageForSlug(docs, "home")?.frameId).toBe("1");
  expect(pageForSlug(docs, "terms")?.frameId).toBe("2");
});
