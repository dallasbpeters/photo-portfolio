import { describe, expect, it } from "vitest";
import { deckFrames } from "../../../../src/boards/present/deckSlides";
import type { BoardItem } from "../../../../src/types";

const frame = (id: string, x: number, cardSide?: string): BoardItem =>
  ({
    config: cardSide ? { cardSide } : {},
    height: 200,
    id,
    kind: "frame",
    width: 350,
    x,
    y: 0,
  }) as unknown as BoardItem;

const inside = (id: string, x: number): BoardItem =>
  ({
    body: "Words",
    height: 20,
    id,
    kind: "text",
    width: 100,
    x: x + 10,
    y: 10,
  }) as unknown as BoardItem;

const board = (frames: BoardItem[]): BoardItem[] => [
  ...frames,
  ...frames.map((f) => inside(`${f.id}-text`, f.x)),
];

const ids = (items: BoardItem[]) => deckFrames(items).map((f) => f.id);

describe("a business card's sides on the canvas", () => {
  it("keeps every frame when none is marked", () => {
    expect(
      ids(board([frame("a", 0), frame("b", 400), frame("c", 800)]))
    ).toEqual(["a", "b", "c"]);
  });

  it("puts the frame marked as the back after the front", () => {
    expect(
      ids(board([frame("a", 0), frame("b", 400), frame("c", 800, "back")]))
    ).toEqual(["a", "c"]);
  });

  it("follows both marks, whatever the reading order", () => {
    expect(
      ids(
        board([
          frame("a", 0, "back"),
          frame("b", 400),
          frame("c", 800, "front"),
        ])
      )
    ).toEqual(["c", "a"]);
  });
});
