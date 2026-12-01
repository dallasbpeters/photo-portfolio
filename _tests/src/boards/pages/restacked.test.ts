import { expect, it } from "vitest";
import { restacked } from "../../../../src/boards/pages/PageCanvasMenu";

const list = ["a", "b", "c"].map((id) => ({ id }));
const ids = (items: { id: string }[]) => items.map((item) => item.id);

it("moves a layer in paint order and leaves an edge move alone", () => {
  expect(ids(restacked(list, "a", "forward"))).toEqual(["b", "a", "c"]);
  expect(ids(restacked(list, "a", "front"))).toEqual(["b", "c", "a"]);
  expect(ids(restacked(list, "c", "backward"))).toEqual(["a", "c", "b"]);
  expect(ids(restacked(list, "c", "back"))).toEqual(["c", "a", "b"]);
  expect(restacked(list, "c", "front")).toBe(list);
  expect(restacked(list, "x", "front")).toBe(list);
});
