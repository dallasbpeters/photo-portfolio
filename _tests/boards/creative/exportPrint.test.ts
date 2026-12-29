import { describe, expect, it, vi } from "vitest";
import { bleedBox } from "../../../boards/creative/exportPng";
import {
  exportPrintPdf,
  ownIds,
  printSpecFor,
} from "../../../boards/creative/exportPrint";
import { cropMarksSvg, printHtml } from "../../../boards/creative/printHtml";
import { BLANK_ITEM } from "../../../components/admin/boardEditor/placement";
import type { BoardItem } from "../../../types";

const COLOURED_BLEED = /#bleed\{[^}]*background:#0b3d2e/;
const WHITE_BLEED = /#bleed\{[^}]*background:#fff/;

const frame = {
  ...BLANK_ITEM,
  body: "Print · Poster · 18×24 · 5400×7200",
  height: 240,
  id: "f",
  kind: "frame",
  width: 180,
  x: 0,
  y: 0,
} as BoardItem;

const rect = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string
) =>
  ({
    ...BLANK_ITEM,
    config: {
      fill,
      opacity: 1,
      radius: 0,
      stroke: "#00000000",
      strokeWidth: 0,
      tool: "rect",
    },
    height: h,
    id,
    kind: "drawing",
    width: w,
    x,
    y,
    z: 1,
  }) as BoardItem;

/** The name, laid out in white. */
const WHITE_NAME = /color:rgb\(255, 255, 255\)[^>]*>Vin Gokhale/;

describe("print export", () => {
  it("reads the trim from the frame's print size, with the right bleed", () => {
    expect(printSpecFor(frame)).toEqual({
      bleedIn: 0.125,
      heightIn: 24,
      widthIn: 18,
    });
    const a2 = { ...frame, body: "Print · Poster · A2 · 4961×7016" };
    expect(printSpecFor(a2).bleedIn).toBeCloseTo(3 / 25.4, 5);
  });

  it("prints a frame drawn at full print size at that size, not twice it", () => {
    // A synced business card is 1050×600 (3.5×2 in at 300 dpi), and a
    // letter 2550×3300; they printed at 7×4 and 17×22.
    const card = {
      ...frame,
      body: "Business card · Front",
      height: 600,
      width: 1050,
    };
    expect(printSpecFor(card)).toMatchObject({ heightIn: 2, widthIn: 3.5 });
    const letter = {
      ...frame,
      body: "Vin Gokhale · Letter",
      height: 3300,
      width: 2550,
    };
    expect(printSpecFor(letter)).toMatchObject({ heightIn: 11, widthIn: 8.5 });
    // Near a card (1069 wide): snapped to the card it is meant as.
    expect(printSpecFor({ ...card, width: 1069 })).toMatchObject({
      widthIn: 3.5,
    });
    // The canvas's own half-size frames still double.
    const half = { ...frame, body: "Letterhead", height: 1650, width: 1275 };
    expect(printSpecFor(half)).toMatchObject({ heightIn: 11, widthIn: 8.5 });
  });

  it("prints the current bound fill and keeps equal custom colors independent", async () => {
    const scope = document.createElement("div");
    scope.dataset.boardPalette = "";
    scope.style.setProperty("--kit-example-info", "#127766");
    document.body.append(scope);
    try {
      const html = await printHtml(
        frame,
        [
          rect("bound", 10, 10, 20, 20, "var(--kit-example-info, #334455)"),
          rect("custom", 40, 10, 20, 20, "#334455"),
        ],
        () => null,
        { bleedIn: 0, heightIn: 24, marksIn: 0, widthIn: 18 }
      );
      expect(html).toContain("#127766");
      expect(html).toContain("#334455");
      expect(html).not.toContain("var(--kit-example-info");
    } finally {
      scope.remove();
    }
  });

  it("grows layers touching the edge into the bleed, and only those", () => {
    const edge = rect("e", 0, 0, 180, 120, "#ff0000");
    expect(bleedBox(edge, frame, 2)).toEqual({
      height: 122,
      width: 184,
      x: -2,
      y: -2,
    });
    const inside = rect("i", 20, 20, 50, 50, "#00ff00");
    expect(bleedBox(inside, frame, 2)).toEqual({
      height: 50,
      width: 50,
      x: 20,
      y: 20,
    });
  });

  it("lays the sheet out at paper size, with the bleed and the marks", async () => {
    const letter = {
      ...frame,
      body: "Print · Flyer · Letter · 2550×3300",
      height: 110,
      width: 85,
    };
    const words = {
      ...BLANK_ITEM,
      body: "Build Slow",
      height: 20,
      id: "t",
      kind: "text",
      width: 85,
      x: 0,
      y: 0,
      z: 2,
    } as BoardItem;
    const html = await printHtml(
      letter,
      [rect("bg", 0, 0, 85, 110, "#123456"), words],
      () => null,
      { bleedIn: 0.125, heightIn: 11, marksIn: 0.25, widthIn: 8.5 }
    );
    // 8.5 × 11 in, plus ⅛ in bleed and ¼ in marks on each side.
    expect(html).toContain("@page{size:9.25in 11.75in;margin:0}");
    // 96 px to the inch: the background runs 12 px past each trim edge.
    expect(html).toContain("left:-12px");
    expect(html).toContain("width:840px");
    expect(html).toContain("height:1080px");
    expect(html).toContain('stroke="#000"');
  });

  it("fills the trim and the bleed with the frame's own colour", async () => {
    const coloured = { ...frame, config: { fill: "#0b3d2e" } } as BoardItem;
    const html = await printHtml(coloured, [], () => null, {
      bleedIn: 0.125,
      heightIn: 24,
      marksIn: 0,
      widthIn: 18,
    });
    expect(html).toMatch(COLOURED_BLEED);
    const plain = await printHtml(frame, [], () => null, {
      bleedIn: 0.125,
      heightIn: 24,
      marksIn: 0,
      widthIn: 18,
    });
    expect(plain).toMatch(WHITE_BLEED);
  });

  it("draws crop marks only when there is a margin for them", () => {
    const marks = cropMarksSvg({
      bleedIn: 0.125,
      heightIn: 11,
      marksIn: 0.25,
      widthIn: 8.5,
    });
    // Trim's left edge: ¼ in margin + ⅛ in bleed = 36 px; the mark stops at the margin.
    expect(marks).toContain("M36 0V24");
    expect(marks).toContain("M0 36H24");
    expect(
      cropMarksSvg({ bleedIn: 0.125, heightIn: 1, marksIn: 0, widthIn: 1 })
    ).toBe("");
  });
});

describe("printing away from the editor", () => {
  it("keeps the text when there is no editor to measure it (the Mac sync)", async () => {
    const card = {
      ...frame,
      body: "Business card · Front",
      height: 120,
      width: 210,
    };
    const name = {
      ...BLANK_ITEM,
      body: "Vin Gokhale",
      height: 20,
      id: "name",
      kind: "text",
      width: 120,
      x: 10,
      y: 10,
      z: 2,
    } as BoardItem;
    let sent = "";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((_url, init) => {
        sent = String(init?.body ?? "");
        return Promise.resolve(new Response("stop here", { status: 500 }));
      });
    try {
      await expect(
        exportPrintPdf(
          card,
          [rect("bg", 0, 0, 210, 120, "#222222"), name],
          null,
          {
            bleed: true,
            cmyk: false,
            marks: true,
          }
        )
      ).rejects.toThrow();
      expect(sent).toContain("Vin Gokhale");
      // A text with no color is white, as the frame editor shows it.
      expect(sent).toMatch(WHITE_NAME);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe("ownIds", () => {
  it("keeps one page's patterns and gradients its own", () => {
    const svg =
      '<svg><defs><pattern id="g"/></defs><rect fill="url(#g)"/><use href="#g"/></svg>';
    expect(ownIds(svg, "p1-")).toBe(
      '<svg><defs><pattern id="p1-g"/></defs><rect fill="url(#p1-g)"/><use href="#p1-g"/></svg>'
    );
  });
});
