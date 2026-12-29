import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  mayLoad,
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

describe("what a client's print may load", () => {
  const SITE = "https://www.dallaspeters.com";
  it("loads the site, Blob, fonts and inline data", () => {
    for (const url of [
      `${SITE}/fonts/a.woff2`,
      "https://abc.public.blob.vercel-storage.com/portfolio/a.jpg",
      "https://fonts.gstatic.com/s/inter.woff2",
      "https://use.typekit.net/abc.css",
      "data:image/png;base64,AAAA",
    ]) {
      expect(mayLoad(url, SITE)).toBe(true);
    }
  });

  it("loads nothing private or unknown", () => {
    for (const url of [
      "http://169.254.169.254/latest/meta-data",
      "http://localhost:3000/api/admin",
      "https://evil.example/x.css",
      "https://public.blob.vercel-storage.com.evil.example/a.jpg",
      "file:///etc/passwd",
      "http://abc.public.blob.vercel-storage.com/a.jpg",
    ]) {
      expect(mayLoad(url, SITE)).toBe(false);
    }
  });
});
