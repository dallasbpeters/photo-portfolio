import { beforeAll, describe, expect, it } from "vitest";
import {
  boardPassFor,
  boardPassValid,
  cleanAuthor,
  parseChanges,
  unlockBoard,
} from "../../../api/_lib/boardVisitorEdit.js";
import { hashPassword } from "../../../api/_lib/reviewAccess.js";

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
      "../../../config/visitorText.js"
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

describe("saving a text layer opened to visitors", () => {
  it("keeps the switch and its name through the save", async () => {
    const { parseIncomingItem } = await import(
      "../../../api/_lib/boardItemParse.js"
    );
    const saved = parseIncomingItem({
      body: "Start with the way you quote today",
      config: { visitorEdit: true, visitorLabel: "Headline" },
      height: 40,
      id: "0b9f3c1e-6b8a-4e3c-9f55-2c1d4e5f6a70",
      kind: "text",
      width: 300,
      x: 0,
      y: 0,
      z: 1,
    });
    expect(saved?.config).toMatchObject({
      visitorEdit: true,
      visitorLabel: "Headline",
    });
  });
});

describe("what a visitor may change on a component copy", () => {
  it("takes its text and a plain hex color, and nothing else", async () => {
    const { visitorRules } = await import(
      "../../../api/_lib/boardVisitorEdit.js"
    );
    const { allowed } = visitorRules(
      [{ config: { component: "c1" }, id: "copy", kind: "component" }],
      [
        {
          id: "c1",
          props: [
            { id: "title", type: "text" },
            { id: "ink", type: "color" },
            { id: "logo", type: "image" },
            { id: "locked", overridable: false, type: "text" },
          ],
        },
      ]
    );
    const change = (propId: string, value: string) =>
      allowed({ itemId: "copy", propId, value });
    expect(change("title", "New words")).toBe(true);
    expect(change("ink", "#0048b0")).toBe(true);
    expect(change("ink", "red; background:url(x)")).toBe(false);
    expect(change("logo", "https://example.com/x.png")).toBe(false);
    expect(change("locked", "No")).toBe(false);
  });
});

describe("a board open to anyone with the link", () => {
  it("is open only when marked so", async () => {
    const { isOpenBoard } = await import(
      "../../../api/_lib/boardVisitorEdit.js"
    );
    expect(isOpenBoard({ open: true })).toBe(true);
    expect(isOpenBoard({ hash: "h", salt: "s" })).toBe(false);
    expect(isOpenBoard(null)).toBe(false);
  });
});
