import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  familyName,
  fontFor,
  kindOfPage,
  PDF_SCALE,
  pageComposition,
  pageParts,
  readPdf,
} from "../../../components/client/pdfDesign";

/** A business card: a blue page, a name and a job title over it. */
const cardPdf = async () => {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([252, 144]);
  page.drawRectangle({
    color: rgb(0.1, 0.2, 0.4),
    height: 144,
    width: 252,
    x: 0,
    y: 0,
  });
  page.drawText("Jane Doe", {
    color: rgb(1, 1, 1),
    font: bold,
    size: 18,
    x: 20,
    y: 90,
  });
  page.drawText("Photographer", {
    color: rgb(0.9, 0.8, 0.3),
    font: bold,
    size: 10,
    x: 20,
    y: 70,
  });
  page.drawCircle({ color: rgb(0.9, 0.3, 0.2), size: 20, x: 200, y: 72 });
  doc.addPage([252, 144]);
  const bytes = await doc.save();
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
};

describe("pdfDesign", () => {
  it("reads each page as an SVG with its words kept as words", async () => {
    const pages = await readPdf(await cardPdf());
    expect(pages).toHaveLength(2);
    expect(pages[0]?.width).toBe(252);
    expect(pages[0]?.svg).toContain("Jane Doe");
    expect(kindOfPage(pages[0] ?? { height: 0, svg: "", width: 0 })).toBe(
      "card"
    );
  });

  it("cuts a page into drawings and lines of words, in order", async () => {
    const [page] = await readPdf(await cardPdf());
    const parts = pageParts(page?.svg ?? "");
    expect(parts.map((p) => p.kind)).toEqual(["svg", "text", "text", "svg"]);
    const [, name] = parts;
    expect(name).toMatchObject({
      color: "#ffffff",
      size: 18,
      text: "Jane Doe",
      weight: 700,
    });
    if (name?.kind === "text") {
      expect(name.x).toBeCloseTo(20);
      // pdf-lib's y is from the bottom; the SVG's from the top.
      expect(name.y).toBeCloseTo(144 - 90);
      expect(name.width).toBeGreaterThan(60);
    }
  });

  it("makes a frame of text layers and SVG layers at 300 dpi", async () => {
    const [page] = await readPdf(await cardPdf());
    const uploaded: string[] = [];
    const made = await pageComposition({
      page: page ?? { height: 0, svg: "", width: 0 },
      title: "Card",
      typefaces: [],
      upload: async (file) => {
        uploaded.push(await file.text());
        return `https://example.com/${uploaded.length}.svg`;
      },
    });
    expect(made.width).toBe(1050);
    expect(made.height).toBe(600);
    expect(made.items.map((i) => i.kind)).toEqual([
      "reference",
      "text",
      "text",
      "reference",
    ]);
    const [, name] = made.items;
    expect(name?.body).toBe("Jane Doe");
    expect(name?.fontSize).toBe(Math.round(18 * PDF_SCALE));
    expect(name?.x).toBe(Math.round(20 * PDF_SCALE));
    expect(uploaded[0]).toContain("<svg");
    expect(uploaded[0]).not.toContain("Jane Doe");
  });

  it("names a PDF's font as the board does", () => {
    expect(familyName("ABCDEF+OpenSans-Bold")).toBe("Open Sans");
    expect(familyName("Montserrat")).toBe("Montserrat");
    expect(
      fontFor("XYZABC+Lora-Italic", [
        { name: "Lora", ref: "a:abc12:lora", role: "body", weights: [400] },
      ])
    ).toBe("a:abc12:lora");
    expect(fontFor("Inter", [])).toBe("g:Inter");
  });

  it("takes a letter sheet for a letterhead", () => {
    expect(kindOfPage({ height: 792, svg: "", width: 612 })).toBe("letterhead");
  });
});

/** An 8×8 sky-blue CMYK JPEG, the way print PDFs (Canva's) hold photos. */
const CMYK_JPEG =
  "/9j/7gAOQWRvYmUAZAAAAAAA/9sAQwADAgIDAgIDAwMDBAMDBAUIBQUEBAUKBwcGCAwKDAwLCgsLDQ4SEA0OEQ4LCxAWEBETFBUVFQwPFxgWFBgSFBUU/8AAFAgACAAIBEMRAE0RAFkRAEsRAP/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/aAA4EQwBNAFkASwAAPwD5yr6zr9U6/VOv/9k=";

describe("a print PDF's photo", () => {
  it("comes in as RGB, not a CMYK JPEG a browser draws inverted", async () => {
    const doc = await PDFDocument.create();
    const photo = await doc.embedJpg(
      Uint8Array.from(atob(CMYK_JPEG), (c) => c.charCodeAt(0))
    );
    doc
      .addPage([252, 144])
      .drawImage(photo, { height: 144, width: 252, x: 0, y: 0 });
    const [page] = await readPdf((await doc.save()).buffer as ArrayBuffer);
    expect(page?.svg).not.toContain("data:image/jpeg");
    expect(page?.svg).toContain("data:image/png");
  });
});
