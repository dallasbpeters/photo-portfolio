import { describe, expect, it } from "vitest";
import {
  deckPptx,
  pptxColor,
  slideParts,
} from "../../../../src/boards/io/deckPptx";
import {
  deckFrames,
  deckSlides,
} from "../../../../src/boards/present/deckSlides";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

/** A board's frames as slides, and as a PowerPoint file. */

const item = (id: string, over: Partial<BoardItem>): BoardItem =>
  ({
    ...BLANK_ITEM,
    height: 100,
    id,
    rotation: 0,
    width: 100,
    x: 0,
    y: 0,
    z: 1,
    ...over,
  }) as BoardItem;

const frame = (id: string, x: number, width = 1600, height = 900) =>
  item(id, {
    body: id,
    config: { designed: true },
    height,
    kind: "frame",
    width,
    x,
    z: 0,
  });
const text = (id: string, x: number, body = id) =>
  item(id, { body, kind: "text", width: 600, x, y: 50, z: 2 });
const box = (id: string, x: number, z = 1) =>
  item(id, {
    config: {
      fill: "#ff5500",
      radius: 0,
      stroke: "#000",
      strokeWidth: 0,
      tool: "rect",
    },
    kind: "drawing",
    x,
    y: 200,
    z,
  });

describe("deckSlides", () => {
  it("is a slide per frame that has something on it, left to right", () => {
    const items = [
      frame("second", 2000),
      text("b", 2100),
      frame("first", 0),
      text("a", 100),
      frame("empty", 4000),
    ];
    expect(deckFrames(items).map((f) => f.id)).toEqual(["first", "second"]);
    expect(deckSlides(items)).toMatchObject([
      { count: 2, index: 1, title: "first" },
      { count: 2, index: 2, title: "second" },
    ]);
  });
});

describe("slideParts", () => {
  it("keeps words apart from what is drawn, in their order", () => {
    const parts = slideParts([
      box("one", 0),
      box("two", 200),
      text("words", 0),
      text("blank", 0, "  "),
      box("three", 400),
    ]);
    expect(parts.map((part) => part.kind)).toEqual(["drawn", "text", "drawn"]);
  });
});

it("writes a color as PowerPoint does", () => {
  expect(pptxColor("#f50")).toEqual({ color: "FF5500", transparency: 0 });
  expect(pptxColor("#000", 0.25)).toEqual({
    color: "000000",
    transparency: 75,
  });
});

describe("deckPptx", () => {
  it("makes a file with a slide per frame", async () => {
    const items = [
      frame("f1", 0),
      box("b", 50),
      text("a", 100, "Hello there"),
      frame("f2", 2000),
      text("c", 2100),
    ];
    const file = await deckPptx("Pitch", items);
    const bytes = new Uint8Array((await file?.arrayBuffer()) ?? []);
    // A zip's file names are plain text in its list of files.
    const names = new TextDecoder("latin1").decode(bytes);
    expect(names.startsWith("PK")).toBe(true);
    expect(names).toContain("ppt/slides/slide2.xml");
    expect(names).not.toContain("ppt/slides/slide3.xml");
  });

  it("is nothing when the board has no slides", async () => {
    expect(await deckPptx("Empty", [text("a", 0)])).toBeNull();
  });
});
