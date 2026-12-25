import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  oneAtATime,
  setPrintBoxes,
  sheetSize,
  sheetSpecFrom,
} from "../../../api/_lib/printSheet.js";

describe("print sheet", () => {
  it("takes a sane sheet and refuses the rest", () => {
    expect(
      sheetSpecFrom({
        bleedIn: 0.125,
        heightIn: 11,
        marksIn: 0.25,
        widthIn: 8.5,
      })
    ).toEqual({ bleedIn: 0.125, heightIn: 11, marksIn: 0.25, widthIn: 8.5 });
    expect(sheetSpecFrom({ heightIn: 11, widthIn: 8.5 })?.bleedIn).toBe(0);
    expect(sheetSpecFrom({ heightIn: 11, widthIn: 900 })).toBeNull();
    expect(sheetSpecFrom({ heightIn: "11", widthIn: 8.5 })).toBeNull();
  });

  it("marks the trim and bleed on the printed page", async () => {
    const spec = { bleedIn: 0.125, heightIn: 11, marksIn: 0.25, widthIn: 8.5 };
    const size = sheetSize(spec);
    expect(size).toEqual({ heightIn: 11.75, widthIn: 9.25 });
    const doc = await PDFDocument.create();
    doc.addPage([size.widthIn * 72, size.heightIn * 72]);
    const out = await PDFDocument.load(
      await setPrintBoxes(await doc.save(), spec)
    );
    const [page] = out.getPages();
    expect(page?.getTrimBox()).toEqual({
      height: 792,
      width: 612,
      x: 27,
      y: 27,
    });
    expect(page?.getBleedBox()).toEqual({
      height: 810,
      width: 630,
      x: 18,
      y: 18,
    });
  });
});

describe("oneAtATime", () => {
  it("runs one print at a time, and a failed one does not stop the next", async () => {
    let running = 0;
    let most = 0;
    const job = (fail: boolean) => async () => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
      if (fail) {
        throw new Error("crashed");
      }
      return "pdf";
    };
    const results = await Promise.allSettled([
      oneAtATime(job(false)),
      oneAtATime(job(true)),
      oneAtATime(job(false)),
    ]);
    expect(most).toBe(1);
    expect(results.map((r) => r.status)).toEqual([
      "fulfilled",
      "rejected",
      "fulfilled",
    ]);
  });
});
