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

it("keeps how a Studio picture was made beside its address", () => {
  if (!blog) {
    throw new Error("No collection");
  }
  const recipe = JSON.stringify({ tool: "mesh", values: { seed: 4 } });
  const made = cleanItem(blog, {
    id: "i",
    title: "Post",
    values: {
      coverImage: "https://blob.test/mesh.png",
      "coverImage.studio": recipe,
    },
  });
  expect(made?.values["coverImage.studio"]).toBe(recipe);
  // With no picture, or no recipe to read, nothing is kept.
  const none = cleanItem(blog, {
    id: "i",
    title: "Post",
    values: { "coverImage.studio": recipe },
  });
  expect(none?.values["coverImage.studio"]).toBeUndefined();
  const broken = cleanItem(blog, {
    id: "i",
    title: "Post",
    values: { coverImage: "https://blob.test/a.png", "coverImage.studio": "{" },
  });
  expect(broken?.values["coverImage.studio"]).toBeUndefined();
});
