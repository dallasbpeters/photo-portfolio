import { expect, it } from "vitest";
import { bindPage } from "../../config/cmsBinding.js";
import type { PageDesign } from "../../config/pageDesign.js";
import {
  blocksToHtml,
  collectionNameOf,
  imageUrlOf,
  isSanityCollection,
  sanityToCms,
} from "../../config/sanityCms.js";

const source = {
  dataset: "production",
  projectId: "6bd3kvum",
  studioUrl: "https://example.sanity.studio/",
};

const body = [
  {
    _type: "block",
    children: [{ _type: "span", text: "Hello <world>" }],
    style: "h2",
  },
  { _type: "block", children: [{ _type: "span", text: "Body" }] },
];

const docs = [
  {
    _createdAt: "2026-01-01T00:00:00Z",
    _id: "author-1",
    _type: "author",
    name: "Addison",
  },
  {
    _id: "post-1",
    _type: "blogPost",
    author: { _ref: "author-1", _type: "reference" },
    body,
    coverImage: {
      _type: "image",
      asset: { _ref: "image-abc123-1200x800-jpg", _type: "reference" },
    },
    featured: true,
    link: "https://example.com/post",
    publishedAt: "2026-02-03T10:00:00Z",
    rating: 4,
    slug: { _type: "slug", current: "first-post" },
    title: "First post",
  },
  { _id: "post-2", _type: "blogPost", title: "Second post" },
];

it("names a collection from its document type", () => {
  expect(collectionNameOf("blogPost")).toBe("Blog posts");
  expect(collectionNameOf("news")).toBe("News");
});

it("turns an image asset reference into its CDN address", () => {
  expect(imageUrlOf(source, "image-abc123-1200x800-jpg")).toBe(
    "https://cdn.sanity.io/images/6bd3kvum/production/abc123-1200x800.jpg"
  );
  expect(imageUrlOf(source, "file-abc")).toBeNull();
});

it("writes portable text as escaped HTML", () => {
  expect(blocksToHtml(body)).toBe("<h2>Hello &lt;world&gt;</h2><p>Body</p>");
});

it("makes a read-only collection per type and an item per document", () => {
  const { collections, items } = sanityToCms(source, docs);
  const posts = collections.find((c) => c.id === "sanity:blogPost");
  expect(posts && isSanityCollection(posts)).toBe(true);
  expect(posts?.name).toBe("Blog posts");
  expect(posts?.editUrl).toBe(
    "https://example.sanity.studio/structure/blogPost"
  );
  expect(posts?.fields.map((f) => [f.id, f.type])).toEqual([
    ["author", "reference"],
    ["body", "richText"],
    ["coverImage", "image"],
    ["featured", "toggle"],
    ["link", "link"],
    ["publishedAt", "date"],
    ["rating", "number"],
  ]);
  expect(posts?.fields[0]?.collectionId).toBe("sanity:author");

  const first = items.find((i) => i.id === "post-1");
  expect(first).toMatchObject({
    collectionId: "sanity:blogPost",
    slug: "first-post",
    status: "published",
    title: "First post",
  });
  expect(first?.values.coverImage).toBe(
    "https://cdn.sanity.io/images/6bd3kvum/production/abc123-1200x800.jpg"
  );
  expect(first?.values.author).toBe("author-1");
  expect(first?.editUrl).toContain("/intent/edit/id=post-1;type=blogPost");
  expect(items.find((i) => i.id === "post-2")?.slug).toBe("second-post");
  expect(items.find((i) => i.id === "author-1")?.title).toBe("Addison");
});

it("binds Sanity fields into a page like any CMS field", () => {
  const content = sanityToCms(source, docs);
  const page = {
    boxes: {},
    cms: {
      bindings: {
        cover: { field: "coverImage", to: "image" },
        heading: { field: "title", to: "text" },
      },
      lists: {},
      pageOf: "sanity:blogPost",
    },
    concept: {
      elements: [
        { id: "heading", kind: "heading", text: "Placeholder" },
        { id: "cover", kind: "image" },
      ],
    },
    height: 800,
    version: 1,
    width: 1200,
  } as unknown as PageDesign;
  const item = content.items.find((i) => i.id === "post-1") ?? null;
  const bound = bindPage(page, content, item);
  const [heading, cover] = bound.concept.elements;
  expect(heading?.text).toBe("First post");
  expect(cover?.imageUrl).toContain("cdn.sanity.io");
});
