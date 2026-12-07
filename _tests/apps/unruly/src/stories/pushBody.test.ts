import { expect, it } from "vitest";
import {
  idsToDelete,
  itemsOf,
} from "../../../../../apps/unruly/src/stories/pushBody";

/** The webhook takes stories in the shapes a sender is likely to use. */

const ONE = { id: "s1", title: "Robots" };

it("reads one story, a list, or a list under stories, items or data", () => {
  expect(itemsOf(ONE)).toEqual([ONE]);
  expect(itemsOf([ONE, ONE])).toHaveLength(2);
  expect(itemsOf({ stories: [ONE] })).toEqual([ONE]);
  expect(itemsOf({ items: [ONE] })).toEqual([ONE]);
  expect(itemsOf({ data: [ONE] })).toEqual([ONE]);
});

it("reads nothing from a body that isn't stories", () => {
  expect(itemsOf("text")).toEqual([]);
  expect(itemsOf(null)).toEqual([]);
  expect(itemsOf({ delete: ["s1"] })).toEqual([]);
});

it("takes only real ids to delete", () => {
  expect(idsToDelete({ delete: ["s1", "", 4, "s2"] })).toEqual(["s1", "s2"]);
  expect(idsToDelete({ delete: "s1" })).toEqual([]);
  expect(idsToDelete([ONE])).toEqual([]);
});
