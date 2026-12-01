import { expect, it } from "vitest";
import {
  cleanCollection,
  cleanItem,
  fieldIdOf,
  fieldValue,
} from "../../config/cmsModel.js";

const blog = cleanCollection({
  fields: [
    { name: "Cover image", type: "image" },
    { name: "Published on", type: "date" },
    { name: "Featured", type: "toggle" },
    { name: "Featured", type: "toggle" },
    { name: "Title", type: "text" },
    { name: "Bad", type: "video" },
  ],
  id: "c1",
  name: "Blog",
});

it("keys fields from their names, uniquely, around the built-in title and slug", () => {
  expect(fieldIdOf("Cover image")).toBe("coverImage");
  expect(fieldIdOf("2nd line!")).toBe("ndLine");
  expect(blog?.slug).toBe("blog");
  expect(blog?.fields.map((f) => f.id)).toEqual([
    "coverImage",
    "publishedOn",
    "featured",
    "featured2",
    "title2",
  ]);
});

it("keeps only values that fit their field", () => {
  if (!blog) {
    throw new Error("no collection");
  }
  const item = cleanItem(blog, {
    id: "i1",
    status: "published",
    title: "Hello World",
    values: {
      coverImage: "javascript:alert(1)",
      featured: true,
      publishedOn: "2026-12-01",
      title2: 4,
    },
  });
  expect(item).toMatchObject({
    slug: "hello-world",
    status: "published",
    values: { featured: true, publishedOn: "2026-12-01" },
  });
  expect(item?.values).not.toHaveProperty("coverImage");
  expect(cleanItem(blog, { id: "x", title: " " })).toBeNull();
  expect(item && fieldValue(item, "title")).toBe("Hello World");
});
