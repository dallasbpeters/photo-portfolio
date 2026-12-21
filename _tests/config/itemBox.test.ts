import { expect, it } from "vitest";
import { parseIncomingItem } from "../../api/_lib/boardItemParse";
import { cleanItemBox } from "../../config/itemBox";

it("keeps a layer's border and padding, in range", () => {
  expect(cleanItemBox({ color: "#ff0000", padding: 9999, width: -3 })).toEqual({
    color: "#ff0000",
    padding: 2000,
    width: 0,
  });
  expect(cleanItemBox({ padding: 0, width: 0 })).toBeNull();
  expect(cleanItemBox("nope")).toBeNull();
});

it("survives the board save on a text layer", () => {
  const box = { color: "#112233", padding: 12, width: 2 };
  const item = parseIncomingItem({
    body: "Hello",
    config: { box },
    height: 100,
    id: "3f1c7a52-8f0e-4c1a-9d1e-2b7a1c9e4f10",
    kind: "text",
    width: 300,
    x: 0,
    y: 0,
    z: 0,
  });
  expect(item?.config?.box).toEqual(box);
});
