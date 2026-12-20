import { describe, expect, it } from "vitest";
import {
  blankSides,
  cleanSides,
  cleanTools,
  cleanWords,
  deckKindOf,
  withContent,
} from "../../config/clientBrand.js";

const DESIGN = {
  "business-card": { cardColor: "#112233", headline: "Sample", logoUrl: "a" },
  "business-card-back": { cardBg: '{"tool":"mesh","values":{}}' },
};

describe("a client's card", () => {
  it("keeps the design and takes only their words", () => {
    const sides = withContent("card", DESIGN, {
      "business-card": {
        cardColor: "#ff0000",
        email: "robin@example.com",
        headline: "Robin Vale",
        logoUrl: "https://elsewhere.example/x.png",
        printNameSize: 300,
      },
      "business-card-back": { cardBg: "", kicker: "Chairs" },
      "not-a-side": { headline: "x" },
    });
    expect(sides).toEqual({
      "business-card": {
        cardColor: "#112233",
        email: "robin@example.com",
        headline: "Robin Vale",
        logoUrl: "a",
      },
      "business-card-back": {
        ...DESIGN["business-card-back"],
        kicker: "Chairs",
      },
    });
  });

  it("can clear a sample word, and can't send a setting as a word", () => {
    const sides = withContent("card", DESIGN, {
      "business-card": { headline: "" },
      "business-card-back": { body: 12 },
    });
    expect(sides["business-card"].headline).toBe("");
    expect(sides["business-card-back"]).not.toHaveProperty("body");
  });

  it("starts from the plain layout when nothing is designed", () => {
    expect(
      withContent("letterhead", blankSides("letterhead"), {
        letterhead: { headColor: "#f00", headline: "Acme" },
      })
    ).toEqual({ letterhead: { headline: "Acme", logoNatural: true } });
  });

  it("keeps a Studio background longer than a line of words", () => {
    const cardBg = JSON.stringify({
      tool: "mesh",
      values: { p: "x".repeat(9000) },
    });
    const sides = cleanSides("card", { "business-card": { cardBg } });
    expect(sides["business-card"].cardBg).toBe(cardBg);
  });
});

describe("cleanWords", () => {
  it("keeps words for the open layers only, as plain capped text", () => {
    const open = new Set(["a", "b"]);
    const words = cleanWords(
      { "": "y", a: "Kim", b: 7, "bad id!": "x", c: "not open" },
      open
    );
    expect(words).toEqual({ a: "Kim" });
    expect(cleanWords({ a: "x".repeat(9000) }).a).toHaveLength(4000);
    expect(cleanWords(null)).toEqual({});
  });

  it("reads an unknown deck kind as slides", () => {
    expect(deckKindOf("card")).toBe("card");
    expect(deckKindOf("poster")).toBe("slides");
  });
});

describe("cleanTools", () => {
  it("reads no list as every tool, and a list as only its real ids", () => {
    expect(cleanTools(undefined)).toBeNull();
    expect(cleanTools(null)).toBeNull();
    expect(cleanTools([])).toEqual([]);
    expect(cleanTools(["mesh", "mesh", 7, "Bad Id", "logo-type"])).toEqual([
      "mesh",
      "logo-type",
    ]);
  });
});
