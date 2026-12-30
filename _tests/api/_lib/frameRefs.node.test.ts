import { expect, it } from "vitest";
import {
  changedDeliverables,
  idMapOf,
  itemIdsOf,
} from "../../../api/_lib/frameRefs";

it("reads only good id pairs", () => {
  expect([...idMapOf({ a: "b", "bad id": "c", d: 3 })]).toEqual([["a", "b"]]);
  expect(itemIdsOf(["a", 2, "b c"])).toEqual(["a"]);
  expect(itemIdsOf(undefined)).toBeNull();
});

it("says null when no deliverable changed, else the new list", () => {
  const list = [
    { boardId: "b1", itemId: "f1", label: "Poster" },
    { boardId: "b2", itemId: "f2", label: "Flyer cover" },
  ];
  expect(changedDeliverables(list, (d) => d)).toBeNull();
  expect(
    changedDeliverables(list, (d) => (d.boardId === "b2" ? null : d))
  ).toEqual([list[0]]);
  expect(
    changedDeliverables(list, (d) =>
      d.itemId === "f1" ? { ...d, boardId: "b9", itemId: "g1" } : d
    )
  ).toEqual([{ boardId: "b9", itemId: "g1", label: "Poster" }, list[1]]);
});
