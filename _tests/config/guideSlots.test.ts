import { describe, expect, it } from "vitest";
import { cleanGuideSlots, slotLabel } from "../../config/guideSlots";

describe("cleanGuideSlots", () => {
  it("keeps one item per slot, the last one stated", () => {
    expect(
      cleanGuideSlots([
        { boardId: "b1", itemId: "f1", slot: "cover" },
        { boardId: "b1", itemId: "f2", slot: "cover" },
      ])
    ).toEqual([{ boardId: "b1", itemId: "f2", slot: "cover" }]);
  });

  it("drops unknown slots and malformed ids", () => {
    expect(
      cleanGuideSlots([
        { boardId: "b1", itemId: "f1", slot: "nowhere" },
        { boardId: "b 1", itemId: "f1", slot: "story" },
        { boardId: "b1", slot: "story" },
        null,
      ])
    ).toEqual([]);
  });

  it("keeps a trimmed caption, and none when blank", () => {
    expect(
      cleanGuideSlots([
        {
          boardId: "b",
          caption: "  At the bench  ",
          itemId: "i",
          slot: "imagery-1",
        },
        { boardId: "b", caption: "   ", itemId: "j", slot: "imagery-2" },
      ])
    ).toEqual([
      { boardId: "b", caption: "At the bench", itemId: "i", slot: "imagery-1" },
      { boardId: "b", itemId: "j", slot: "imagery-2" },
    ]);
  });

  it("names a slot by its section", () => {
    expect(slotLabel("logo-in-use")).toBe("Logo · Logo in use");
  });
});
