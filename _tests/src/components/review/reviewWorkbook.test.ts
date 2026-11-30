import { describe, expect, it } from "vitest";
import type { ReviewExportRow } from "../../../../config/reviewExport.js";
import { reviewWorkbook } from "../../../../src/components/review/reviewWorkbook";

const row: ReviewExportRow = {
  comments: "Vin: On it",
  decidedBy: "Vin",
  kind: "Issue",
  link: "https://x.test/review/a#note-p1",
  n: 1,
  note: "The button is 2.2:1.",
  priority: "Must fix",
  screen: "Home",
  status: "Accepted",
  title: "Low contrast",
  wcag: "1.4.3",
};

describe("reviewWorkbook", () => {
  it("writes a sheet Excel reads back, with a Status list", async () => {
    const blob = await reviewWorkbook([row]);
    const { Workbook } = await import("exceljs");
    const book = new Workbook();
    await book.xlsx.load(await blob.arrayBuffer());
    const sheet = book.getWorksheet("Notes");
    expect(sheet?.getRow(1).getCell(1).value).toBe("#");
    expect(sheet?.getRow(2).getCell(5).value).toBe("Low contrast");
    expect(sheet?.getRow(2).getCell(8).value).toBe("Accepted");
    expect(sheet?.getRow(2).getCell(8).dataValidation).toMatchObject({
      formulae: ['"Accepted,Not doing"'],
      type: "list",
    });
  });
});
