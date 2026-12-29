import { describe, expect, it } from "vitest";
import { slideDecksOf } from "../../config/clientBrand";

describe("slideDecksOf", () => {
  it("shows one deck per canvas, not one per slide", () => {
    const decks = [
      {
        boardId: "t",
        frameId: "f1",
        id: "s1",
        kind: "slides",
        name: "Presentation slide",
      },
      {
        boardId: "t",
        frameId: null,
        id: "whole",
        kind: "slides",
        name: "viaskai-template",
      },
      {
        boardId: "t",
        frameId: "f2",
        id: "s2",
        kind: "slides",
        name: "Presentation slide",
      },
      { boardId: "c", frameId: "c1", id: "card", kind: "card", name: "Card" },
    ];
    expect(slideDecksOf(decks)).toEqual([
      {
        boardId: "t",
        frameId: null,
        id: "whole",
        kind: "slides",
        name: "viaskai-template",
      },
    ]);
  });

  it("opens a canvas shared only slide by slide as the whole canvas", () => {
    const decks = [
      { boardId: "t", frameId: "f1", id: "s1", kind: "slides", name: "Deck" },
      { boardId: "t", frameId: "f2", id: "s2", kind: "slides", name: "Deck" },
    ];
    expect(slideDecksOf(decks)).toEqual([
      { boardId: "t", frameId: null, id: "s1", kind: "slides", name: "Deck" },
    ]);
  });
});
