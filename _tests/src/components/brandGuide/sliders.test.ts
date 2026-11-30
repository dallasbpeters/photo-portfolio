import { describe, expect, it } from "vitest";
import {
  nearestRegular,
  weightName,
} from "../../../../src/components/brandGuide/GuideTypeTools";
import { splitAfterKey } from "../../../../src/components/brandGuide/LogoCompare";
import {
  pieceAfterKey,
  pieceAt,
} from "../../../../src/components/brandGuide/ReelScrub";

describe("the reel's scrubber", () => {
  it("takes a press along the strip to the nearest piece", () => {
    expect(pieceAt(0, 300, 7)).toBe(0);
    expect(pieceAt(300, 300, 7)).toBe(6);
    expect(pieceAt(150, 300, 7)).toBe(3);
    // Dragged past either end, it stays at that end.
    expect(pieceAt(-40, 300, 7)).toBe(0);
    expect(pieceAt(900, 300, 7)).toBe(6);
    expect(pieceAt(10, 300, 1)).toBe(0);
  });

  it("moves by the arrows and jumps by Home and End, within the pieces", () => {
    expect(pieceAfterKey("ArrowRight", 2, 7)).toBe(3);
    expect(pieceAfterKey("ArrowLeft", 0, 7)).toBe(0);
    expect(pieceAfterKey("End", 2, 7)).toBe(6);
    expect(pieceAfterKey("Home", 5, 7)).toBe(0);
    expect(pieceAfterKey("PageUp", 4, 7)).toBe(6);
    expect(pieceAfterKey("Enter", 4, 7)).toBeNull();
  });
});

describe("the logo comparison", () => {
  it("moves its line by keys, kept between the edges", () => {
    expect(splitAfterKey("ArrowRight", 50)).toBe(55);
    expect(splitAfterKey("ArrowLeft", 2)).toBe(0);
    expect(splitAfterKey("PageUp", 90)).toBe(100);
    expect(splitAfterKey("Home", 60)).toBe(0);
    expect(splitAfterKey("Tab", 60)).toBeNull();
  });
});

describe("the type tester", () => {
  it("names the weights as a type designer would", () => {
    expect(weightName(400)).toBe("Regular");
    expect(weightName(700)).toBe("Bold");
    expect(weightName(450)).toBe("450");
  });

  it("starts on Regular, or the weight nearest it", () => {
    expect(nearestRegular([100, 200, 300, 400, 700])).toBe(3);
    expect(nearestRegular([300, 500, 900])).toBe(0);
    expect(nearestRegular([700, 900])).toBe(0);
  });
});
