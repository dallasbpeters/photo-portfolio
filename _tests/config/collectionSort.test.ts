import { expect, it } from "vitest";
import { nameOf, sortedIds } from "../../config/collectionSort";

const items = [
  {
    createdAt: "2026-01-03",
    id: "c",
    title: null,
    url: "https://x/img-10.jpg",
  },
  { createdAt: "2026-01-01", id: "a", title: "Beach", url: "https://x/z.jpg" },
  {
    createdAt: "2026-01-02",
    id: "b",
    title: null,
    url: "https://x/img-2.jpg?v=1",
  },
];

it("names an item by its title, else its file", () => {
  expect(nameOf(items[0] as (typeof items)[number])).toBe("img-10");
  expect(nameOf(items[2] as (typeof items)[number])).toBe("img-2");
});

it("sorts by name with numbers in order, and by date either way", () => {
  expect(sortedIds(items, "name")).toEqual(["a", "b", "c"]);
  expect(sortedIds(items, "name-desc")).toEqual(["c", "b", "a"]);
  expect(sortedIds(items, "oldest")).toEqual(["a", "b", "c"]);
  expect(sortedIds(items, "newest")).toEqual(["c", "b", "a"]);
});
