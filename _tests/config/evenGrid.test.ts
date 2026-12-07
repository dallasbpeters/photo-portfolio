import { expect, it } from "vitest";
import { evenColumns, gridColumns } from "../../config/slotLayout.js";

const items = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `e${i}` }) as never);

it("spreads a grid's items in full rows: six in threes, eight in fours", () => {
  expect(evenColumns(6)).toBe(3);
  expect(evenColumns(8)).toBe(4);
  expect(evenColumns(10)).toBe(5);
  expect(evenColumns(3)).toBe(3);
  expect(evenColumns(7)).toBeNull();
  expect(evenColumns(1)).toBeNull();
});

it("caps a fitted grid's columns at the even count, and leaves hand-placed items alone", () => {
  const six = gridColumns({ columnMin: 220, elements: items(6), gap: 16 });
  expect(six).toContain("calc((100% - 32px) / 3)");
  expect(gridColumns({ columnMin: 220, elements: items(7), gap: 16 })).toBe(
    "repeat(auto-fill, minmax(min(220px, 100%), 1fr))"
  );
  const placed = items(6).map((e: object, i: number) =>
    i === 0 ? { ...e, gridPlacement: { column: 1 } } : e
  );
  expect(
    gridColumns({ columnMin: 220, elements: placed as never, gap: 16 })
  ).not.toContain("calc");
});
