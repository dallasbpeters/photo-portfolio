import { expect, it } from "vitest";
import { cleanSlot } from "../../config/conceptSlots.js";
import {
  gridColumns,
  gridRows,
  slotGap,
  slotPadding,
} from "../../config/slotLayout.js";

const clean = (value: unknown) =>
  cleanSlot(value, 0, () => {
    throw new Error("no elements here");
  });

it("keeps Framer-style stack and grid settings, bounded", () => {
  expect(
    clean({
      clip: true,
      columnMin: 240,
      columns: 20,
      gap: 900,
      justify: "evenly",
      paddingTop: 40,
      rowGap: 12,
      rowHeight: 300,
      rows: 3,
    })
  ).toEqual({
    clip: true,
    columnMin: 240,
    columns: 12,
    elements: [],
    gap: 400,
    justify: "evenly",
    paddingTop: 40,
    rowGap: 12,
    rowHeight: 300,
    rows: 3,
  });
  expect(clean({ clip: "yes", justify: "sideways" })).toEqual({ elements: [] });
});

it("pads each side over the axis values", () => {
  expect(slotPadding({ elements: [], paddingX: 8, paddingY: 4 })).toBe(
    "4px 8px 4px 8px"
  );
  expect(
    slotPadding({ elements: [], paddingLeft: 32, paddingX: 8, paddingY: 4 })
  ).toBe("4px 8px 4px 32px");
});

it("sets grid tracks by count or by minimum width", () => {
  expect(gridColumns({ columns: 3, elements: [] })).toBe(
    "repeat(3, minmax(0, 1fr))"
  );
  expect(gridColumns({ columnMin: 200, columns: 3, elements: [] })).toBe(
    "repeat(auto-fill, minmax(min(200px, 100%), 1fr))"
  );
  expect(gridRows({ elements: [] })).toEqual({});
  expect(gridRows({ elements: [], rowHeight: 120, rows: 2 })).toEqual({
    gridAutoRows: "120px",
    gridTemplateRows: "repeat(2, 120px)",
  });
  expect(slotGap({ elements: [], gap: 16 })).toBe("16px");
  expect(slotGap({ elements: [], gap: 16, rowGap: 40 })).toBe("40px 16px");
});
