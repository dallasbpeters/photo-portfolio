import { expect, it } from "vitest";
import { checkedMutations } from "../../../api/_lib/sanityPages.js";
import { sitePageId } from "../../../config/sanityPage.js";

const id = sitePageId("board", "frame");

it("lets through changes to this board's page only", () => {
  const ok = [
    {
      createIfNotExists: { _id: id, _type: "sitePage", boardId: "board" },
    },
    { patch: { id, set: { title: "About" } } },
  ];
  expect(checkedMutations(ok, id, "board")).toEqual(ok);
  expect(
    checkedMutations([{ patch: { id: "other", set: {} } }], id, "board")
  ).toBeNull();
  expect(
    checkedMutations(
      [{ createIfNotExists: { _id: id, _type: "sitePage", boardId: "x" } }],
      id,
      "board"
    )
  ).toBeNull();
  expect(checkedMutations([{ delete: { id } }], id, "board")).toBeNull();
  expect(
    checkedMutations([{ patch: { id, ifRevisionID: "r" } }], id, "board")
  ).toBeNull();
  expect(checkedMutations("nope", id, "board")).toBeNull();
});
