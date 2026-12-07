import { expect, it } from "vitest";
import { cleanColumnWidths, cleanSlot } from "../../config/conceptSlots.js";
import { cleanElement } from "../../config/reviewConcept.js";
import { gridColumns } from "../../config/slotLayout.js";

it("keeps column widths that read as widths, and drops the rest", () => {
  expect(cleanColumnWidths("2fr 1fr")).toBe("2fr 1fr");
  expect(cleanColumnWidths(" 320px, 1fr ")).toBe("320px 1fr");
  expect(cleanColumnWidths("40% 60%")).toBe("40% 60%");
  expect(cleanColumnWidths("2fr; color:red")).toBeUndefined();
  expect(cleanColumnWidths("")).toBeUndefined();
});

it("lays a grid out in its column widths, and keeps them through a save", () => {
  const slot = cleanSlot(
    { columnWidths: "2fr 320px", elements: [], layout: "grid" },
    -1,
    cleanElement
  );
  expect(slot.columnWidths).toBe("2fr 320px");
  expect(gridColumns(slot)).toBe("minmax(0, 2fr) 320px");
  // A least column width (as many as fit) wins over set widths.
  expect(gridColumns({ ...slot, columnMin: 200 })).toContain("auto-fill");
});
