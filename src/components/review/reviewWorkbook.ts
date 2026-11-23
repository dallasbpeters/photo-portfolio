import { NOTE_STATUS_LABELS } from "../../../config/reviewDecision.js";
import {
  REVIEW_EXPORT_COLUMNS,
  type ReviewExportRow,
} from "../../../config/reviewExport.js";

const STATUS_LIST = `"${Object.values(NOTE_STATUS_LABELS).join(",")}"`;

/**
 * The notes as an Excel workbook: one sheet, a header that stays in view and
 * filters, text that wraps, and a Status column that offers only Accepted and
 * Not doing. Loaded when asked for, so the review page doesn't carry it.
 */
export const reviewWorkbook = async (
  rows: ReviewExportRow[]
): Promise<Blob> => {
  const { Workbook } = await import("exceljs");
  const book = new Workbook();
  const sheet = book.addWorksheet("Notes", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = REVIEW_EXPORT_COLUMNS.map(({ header, key, width }) => ({
    header,
    key,
    width,
  }));
  for (const row of rows) {
    const added = sheet.addRow({
      ...row,
      link: { hyperlink: row.link, text: "Open" },
    });
    added.alignment = { vertical: "top", wrapText: true };
  }
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.alignment = { vertical: "middle" };
  sheet.autoFilter = {
    from: { column: 1, row: 1 },
    to: { column: REVIEW_EXPORT_COLUMNS.length, row: 1 },
  };
  const statusColumn =
    REVIEW_EXPORT_COLUMNS.findIndex((c) => c.key === "status") + 1;
  for (let r = 2; r <= rows.length + 1; r += 1) {
    sheet.getCell(r, statusColumn).dataValidation = {
      allowBlank: true,
      formulae: [STATUS_LIST],
      type: "list",
    };
  }
  const buffer = await book.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
};

/** Saves a file the browser was handed, under a name. */
export const downloadBlob = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
