import { describe, expect, it } from "vitest";
import { framesPdf, pageSizeOf } from "../../../../src/boards/io/framesPdf";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

/** The whole board as one PDF, a page per designed frame, made in a browser. */

const frame = (id: string, body: string, x: number, w: number, h: number) =>
  ({
    ...BLANK_ITEM,
    body,
    config: { designed: true },
    height: h,
    id,
    kind: "frame",
    rotation: 0,
    width: w,
    x,
    y: 0,
    z: 0,
  }) as BoardItem;

const box = (id: string, x: number, fill: string) =>
  ({
    ...BLANK_ITEM,
    config: { fill, radius: 0, stroke: "#000", strokeWidth: 0, tool: "rect" },
    height: 100,
    id,
    kind: "drawing",
    rotation: 0,
    width: 100,
    x,
    y: 50,
    z: 1,
  }) as BoardItem;

describe("framesPdf", () => {
  it("prints a Letter frame at 8.5 × 11 inches", () => {
    expect(
      pageSizeOf(frame("f", "Print · Flyer · Letter · 2550×3300", 0, 425, 550))
    ).toEqual({
      height: 792,
      width: 612,
    });
  });

  it("sizes any other frame from its pixels, at 96 dpi", () => {
    expect(
      pageSizeOf(
        frame("f", "Instagram · Post · square · 1080×1080", 0, 540, 540)
      )
    ).toEqual({ height: 810, width: 810 });
  });

  it("makes one page per designed frame", async () => {
    const items = [
      frame("f1", "Print · Flyer · Letter · 2550×3300", 0, 425, 550),
      box("b1", 50, "#ff5500"),
      frame("f2", "Second", 1000, 400, 300),
      box("b2", 1050, "#041045"),
    ];
    const seen: number[] = [];
    const { failed, pdf } = await framesPdf(
      items,
      (done) => seen.push(done),
      1
    );
    expect(failed).toEqual([]);
    const text = new TextDecoder("latin1").decode(
      new Uint8Array(await (pdf as Blob).arrayBuffer())
    );
    expect(text).toContain("/Count 2");
    expect(text).toContain("/MediaBox [0 0 612.00 792.00]");
    expect(seen).toEqual([0, 1]);
  });
});
