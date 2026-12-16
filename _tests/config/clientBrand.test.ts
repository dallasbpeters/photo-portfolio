import { describe, expect, it } from "vitest";
import { markedLinesOf } from "../../config/brandMarks";
import { cleanSides, MAX_SIDE_TEXT } from "../../config/clientBrand";

describe("cleanSides", () => {
  it("keeps plain settings on the sides the kind has", () => {
    const sides = cleanSides("card", {
      "business-card": {
        "bad key": "x",
        headline: "Sam",
        nested: { a: 1 },
        showSite: false,
        size: 12,
      },
      letterhead: { headline: "not a card's side" },
    });
    expect(sides).toEqual({
      "business-card": { headline: "Sam", showSite: false, size: 12 },
      "business-card-back": {},
    });
  });

  it("cuts a letter that is too long, and takes nothing for an answer", () => {
    const long = "a".repeat(MAX_SIDE_TEXT + 10);
    expect(
      String(
        cleanSides("letterhead", { letterhead: { kicker: long } }).letterhead
          .kicker
      ).length
    ).toBe(MAX_SIDE_TEXT);
    expect(cleanSides("letterhead", null)).toEqual({ letterhead: {} });
  });
});

describe("markedLinesOf", () => {
  it("gives a client the marked lines and not the notes around them", () => {
    expect(
      markedLinesOf(
        "They pay late.\nEMAIL: hi@acme.com\nPhone: 555\nBudget: 9k"
      )
    ).toBe("EMAIL: hi@acme.com\nPhone: 555");
  });
});
