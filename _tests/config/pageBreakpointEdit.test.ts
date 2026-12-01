import { expect, it } from "vitest";
import { createConcept } from "../../config/conceptDefaults.js";
import {
  isHiddenAt,
  isPlacedAt,
  resetBoxAt,
  withBoxesAt,
  withHeightAt,
  withHiddenAt,
} from "../../config/pageBreakpointEdit.js";
import type { PageDesign } from "../../config/pageDesign.js";

const page: PageDesign = {
  boxes: { a: { height: 100, width: 200, x: 40, y: 40 } },
  concept: createConcept(),
  height: 600,
  kitId: null,
  version: 1,
  width: 1000,
};

it("keeps narrow edits as overrides and leaves desktop alone", () => {
  const box = { height: 80, width: 300, x: 10, y: 20 };
  const placed = withBoxesAt(page, "phone", { a: box });
  expect(placed.boxes).toBe(page.boxes);
  expect(placed.breakpoints?.phone).toEqual({
    boxes: { a: box },
    height: null,
    hidden: [],
  });
  expect(isPlacedAt(placed, "phone", "a")).toBe(true);
  expect(isPlacedAt(placed, "tablet", "a")).toBe(false);
  expect(isPlacedAt(resetBoxAt(placed, "phone", "a"), "phone", "a")).toBe(
    false
  );

  const hidden = withHiddenAt(
    withHiddenAt(placed, "phone", "a", true),
    "phone",
    "a",
    true
  );
  expect(hidden.breakpoints?.phone?.hidden).toEqual(["a"]);
  expect(isHiddenAt(hidden, "phone", "a")).toBe(true);
  expect(
    isHiddenAt(withHiddenAt(hidden, "phone", "a", false), "phone", "a")
  ).toBe(false);

  expect(withHeightAt(page, "tablet", 900).breakpoints?.tablet?.height).toBe(
    900
  );
});
