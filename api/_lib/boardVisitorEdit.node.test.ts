import { beforeAll, describe, expect, it } from "vitest";
import {
  boardPassFor,
  boardPassValid,
  cleanAuthor,
  parseChanges,
  unlockBoard,
} from "./boardVisitorEdit.js";
import { hashPassword } from "./reviewAccess.js";

/**
 * Visitors editing a board: the password gives a pass for that board and
 * that password only, and what they send is cut down to well-formed changes.
 */

beforeAll(() => {
  process.env.JWT_SECRET = "test-secret";
});

describe("the edit password", () => {
  it("gives a pass for the right password, and nothing for a wrong one", () => {
    const access = hashPassword("bullpin");
    const pass = unlockBoard("bullpin", "b1", access);
    expect(pass).toBe(boardPassFor("b1", access));
    expect(unlockBoard("wrong", "b1", access)).toBeNull();
  });

  it("holds only for its board and its current password", () => {
    const access = hashPassword("bullpin");
    const pass = boardPassFor("b1", access);
    expect(boardPassValid(pass, "b1", access)).toBe(true);
    expect(boardPassValid(pass, "b2", access)).toBe(false);
    expect(boardPassValid(pass, "b1", hashPassword("bullpin"))).toBe(false);
    expect(boardPassValid(undefined, "b1", access)).toBe(false);
  });
});

describe("what a visitor sends", () => {
  it("keeps well-formed changes only", () => {
    expect(
      parseChanges([
        { itemId: "a", propId: "p", value: "New words" },
        { itemId: "a", propId: 3, value: "x" },
        "nonsense",
      ])
    ).toEqual([{ itemId: "a", propId: "p", value: "New words" }]);
    expect(parseChanges("nope")).toEqual([]);
  });

  it("needs a name, tidied", () => {
    expect(cleanAuthor("  Mitch   Kelly ")).toBe("Mitch Kelly");
    expect(cleanAuthor("   ")).toBeNull();
    expect(cleanAuthor(7)).toBeNull();
  });
});

describe("a text layer's switch", () => {
  it("is on only for text marked for visitors", async () => {
    const { isVisitorText, withVisitorText } = await import(
      "../../config/visitorText.js"
    );
    const text = { body: "Start here", config: null, kind: "text" };
    const on = withVisitorText(text, true);
    expect(isVisitorText({ ...text, config: on })).toBe(true);
    expect(on.visitorLabel).toBe("Start here");
    expect(
      isVisitorText({ ...text, config: withVisitorText(text, false) })
    ).toBe(false);
    expect(isVisitorText({ config: on, kind: "drawing" })).toBe(false);
  });
});
