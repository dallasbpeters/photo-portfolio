import { describe, expect, it } from "vitest";
import {
  frameKind,
  ORGANIZE_GAP,
  organizeBoard,
} from "../../../boards/geometry/organizeBoard";
import type { BoardItem, BoardItemKind } from "../../../types";

let counter = 0;

const box = (
  x: number,
  y: number,
  width: number,
  height: number,
  kind: BoardItemKind = "photo",
  body: string | null = null
): BoardItem => {
  counter += 1;
  return {
    body,
    config: null,
    creditName: null,
    creditUrl: null,
    fontSize: null,
    height,
    id: `item-${counter}`,
    imageUrl: null,
    kind,
    nodeType: null,
    photoId: null,
    result: null,
    runError: null,
    runState: null,
    thumbUrl: null,
    width,
    x,
    y,
    z: 0,
  };
};

const frame = (x: number, y: number, name: string, w = 400, h = 500) =>
  box(x, y, w, h, "frame", name);

describe("frameKind", () => {
  it("drops the number and the size from the name", () => {
    expect(frameKind(frame(0, 0, "Poster 3"))).toBe("poster");
    expect(frameKind(frame(0, 0, "Business card · 85 × 55 mm"))).toBe(
      "business card"
    );
  });

  it("goes by size when the frame has no name", () => {
    expect(frameKind(box(0, 0, 300, 200, "frame"))).toBe("300x200");
  });
});

describe("organizeBoard", () => {
  it("puts frames of one kind in one row, in name order", () => {
    const p2 = frame(3000, 4000, "Poster 2");
    const card = frame(100, 900, "Card");
    const p1 = frame(5000, 100, "Poster 1");
    const out = organizeBoard([p2, card, p1]);
    const at = (item: BoardItem) => out.find((i) => i.id === item.id);
    // Reading order picks the rows: Poster 1 is first on the board.
    expect(at(p1)).toMatchObject({ x: 100, y: 100 });
    expect(at(p2)).toMatchObject({ x: 100 + 400 + ORGANIZE_GAP, y: 100 });
    expect(at(card)?.y).toBeGreaterThan(100 + 500);
    expect(at(card)?.x).toBe(100);
  });

  it("moves what a frame holds with it, and stores that it holds it", () => {
    const a = frame(0, 0, "A");
    const b = frame(2000, 2000, "B");
    const layer = box(2050, 2050, 100, 100);
    const out = organizeBoard([a, b, layer]);
    const movedB = out.find((i) => i.id === b.id) as BoardItem;
    const movedLayer = out.find((i) => i.id === layer.id) as BoardItem;
    expect(movedLayer.x - movedB.x).toBe(50);
    expect(movedLayer.y - movedB.y).toBe(50);
    expect(movedLayer.config).toMatchObject({ frame: b.id });
  });

  it("leaves a board with one thing on it alone", () => {
    const items = [frame(0, 0, "Only")];
    expect(organizeBoard(items)).toBe(items);
  });
});
