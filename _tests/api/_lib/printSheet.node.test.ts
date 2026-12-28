import { PDFDocument } from "pdf-lib";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A stand-in for the serverless Chromium, which runs as a single process:
 * closing a context kills it, though it still says it is connected.
 */
const press = vi.hoisted(() => ({
  contextRoutes: 0,
  contextsClosed: 0,
  hang: false,
  launches: 0,
  pageRoutes: [] as string[],
  pagesClosed: 0,
  pdf: new Uint8Array() as Uint8Array,
}));
vi.mock("../../../api/_lib/screenshot.js", () => ({
  launch: () => {
    press.launches += 1;
    let dead = false;
    const newPage = () => {
      if (dead) {
        return Promise.reject(
          new Error("Target page, context or browser has been closed")
        );
      }
      return Promise.resolve({
        close: () => {
          press.pagesClosed += 1;
          return Promise.resolve();
        },
        evaluate: () =>
          press.hang ? new Promise(() => undefined) : Promise.resolve(),
        goto: () => Promise.resolve(),
        pdf: () => Promise.resolve(press.pdf),
        route: (pattern: string) => {
          press.pageRoutes.push(pattern);
          return Promise.resolve();
        },
        setViewportSize: () => Promise.resolve(),
        waitForLoadState: () => Promise.resolve(),
      });
    };
    return Promise.resolve({
      close: () => {
        dead = true;
        return Promise.resolve();
      },
      isConnected: () => true,
      newContext: () =>
        Promise.resolve({
          clearCookies: () => Promise.resolve(),
          close: () => {
            press.contextsClosed += 1;
            dead = true;
            return Promise.resolve();
          },
          newPage,
          route: () => {
            press.contextRoutes += 1;
            return Promise.resolve();
          },
        }),
    });
  },
}));

const {
  mayLoad,
  oneAtATime,
  renderSheetPdf,
  setPrintBoxes,
  sheetSize,
  sheetSpecFrom,
} = await import("../../../api/_lib/printSheet.js");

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

describe("renderSheetPdf", () => {
  const card = { bleedIn: 0.125, heightIn: 2, marksIn: 0.25, widthIn: 3.5 };
  const print = (options?: { deadlineMs?: number; lockNetwork?: boolean }) =>
    renderSheetPdf("<p>card</p>", "https://example.com", card, options);

  beforeEach(async () => {
    const doc = await PDFDocument.create();
    doc.addPage([306, 198]);
    press.pdf = await doc.save();
    press.hang = false;
    press.pageRoutes = [];
  });

  it("prints sheet after sheet on one browser, closing only the page", async () => {
    const before = press.launches;
    const closed = press.pagesClosed;
    const first = await print();
    await print();
    await print();
    expect((await PDFDocument.load(first)).getPageCount()).toBe(1);
    expect(press.launches - before).toBe(1);
    expect(press.pagesClosed - closed).toBe(3);
    expect(press.contextsClosed).toBe(0);
  });

  it("locks a client's print on its own page, not the shared context", async () => {
    await print({ lockNetwork: true });
    expect(press.pageRoutes).toEqual([
      "**/*",
      "https://example.com/__print-sheet",
    ]);
    press.pageRoutes = [];
    await print();
    expect(press.pageRoutes).toEqual(["https://example.com/__print-sheet"]);
    expect(press.contextRoutes).toBe(0);
  });

  it("gives up on a print that hangs, and the next print starts fresh", async () => {
    await print();
    const before = press.launches;
    press.hang = true;
    await expect(print({ deadlineMs: 20 })).rejects.toThrow("took longer");
    press.hang = false;
    await expect(print()).resolves.toBeInstanceOf(Uint8Array);
    expect(press.launches - before).toBe(1);
  });
});
