import { describe, expect, it } from "vitest";
import { markedLinesOf } from "../../config/brandMarks";
import {
  brandLabel,
  brandsInOrder,
  cleanSides,
  familyOf,
  MAX_SIDE_TEXT,
} from "../../config/clientBrand";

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

describe("brandsInOrder", () => {
  const row = (
    id: string,
    name: string,
    parentId: string | null,
    memberOf: string
  ) => ({
    id,
    memberOf,
    name,
    parentId,
    tools: memberOf === id ? ["own"] : null,
  });

  it("lists a brand before its sub-brands, each once", () => {
    const shown = brandsInOrder([
      row("k2", "Kids", "k1", "k1"),
      row("k9", "Zed", null, "k9"),
      row("k1", "Acme", null, "k1"),
      row("k3", "Baby", "k1", "k1"),
      // Shared on its own too: that row, with its own tools, is the one kept.
      row("k3", "Baby", "k1", "k3"),
    ]);
    expect(shown.map((brand) => brand.id)).toEqual(["k1", "k3", "k2", "k9"]);
    expect(shown[1].tools).toEqual(["own"]);
  });

  it("names a sub-brand after the brand it is part of", () => {
    const all = [
      { id: "k1", name: "Acme" },
      { id: "k2", name: "Kids", parentId: "k1" },
    ];
    expect(brandLabel(all[1], all)).toBe("Acme · Kids");
    expect(brandLabel(all[0], all)).toBe("Acme");
    // Its parent is not shared with them: its own name is enough.
    expect(brandLabel({ name: "Kids", parentId: "gone" }, all)).toBe("Kids");
  });
});

describe("familyOf", () => {
  const all = [
    { id: "k1", name: "Acme", parentId: null },
    { id: "k2", name: "Kids", parentId: "k1" },
    { id: "k3", name: "Baby", parentId: "k1" },
    { id: "k9", name: "Zed", parentId: null },
  ];
  const ids = (id: string) => familyOf(all, id).map((brand) => brand.id);

  it("gives a brand its sub-brands", () => {
    expect(ids("k1")).toEqual(["k1", "k2", "k3"]);
    expect(ids("k9")).toEqual(["k9"]);
  });

  it("gives a sub-brand the same brands, so the menu keeps them all", () => {
    expect(ids("k2")).toEqual(["k1", "k2", "k3"]);
    expect(ids("k3")).toEqual(ids("k1"));
  });

  it("gives nothing for a brand that is not there", () => {
    expect(ids("nope")).toEqual([]);
  });
});
