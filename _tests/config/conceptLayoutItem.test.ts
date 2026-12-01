import { expect, it } from "vitest";
import {
  cleanLayoutItem,
  layoutItemStyle,
} from "../../config/conceptLayoutItem.js";

it("keeps a layer's size and position, bounded, and drops the rest", () => {
  expect(
    cleanLayoutItem({
      height: { mode: "fit" },
      maxWidth: 99_999,
      position: "sticky",
      top: 24,
      width: { mode: "relative", value: 250 },
      z: 500,
    })
  ).toEqual({
    layoutItem: {
      height: { mode: "fit" },
      maxWidth: 12_000,
      position: "sticky",
      top: 24,
      width: { mode: "relative", value: 100 },
      z: 100,
    },
  });
  expect(
    cleanLayoutItem({ position: "floating", width: { mode: "huge" } })
  ).toEqual({});
  expect(cleanLayoutItem("fill")).toEqual({});
});

it("turns sizes into CSS, leaving Fill to the stack", () => {
  expect(
    layoutItemStyle({
      height: { mode: "fill" },
      minWidth: 120,
      width: { mode: "fixed", value: 320 },
    })
  ).toMatchObject({ height: undefined, minWidth: "120px", width: "320px" });
  expect(layoutItemStyle({ width: { mode: "fit" } }).width).toBe("fit-content");
  // Offsets only count once the layer leaves the flow.
  expect(layoutItemStyle({ top: 10 }).top).toBeUndefined();
  expect(
    layoutItemStyle({ left: 8, position: "absolute", top: 10, z: 2 })
  ).toMatchObject({
    left: "8px",
    position: "absolute",
    top: "10px",
    zIndex: 2,
  });
});
