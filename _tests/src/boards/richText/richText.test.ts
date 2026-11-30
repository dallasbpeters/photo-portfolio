import { describe, expect, it } from "vitest";
import {
  blocksOf,
  isRich,
  plainOf,
  runsOf,
  textOf,
} from "../../../../config/richText";
import { docOf, textOfDoc } from "../../../../src/boards/richText/richDoc";

describe("rich text in a layer's string", () => {
  it("reads bold, italic, both and links as runs", () => {
    expect(
      runsOf("A **bold** and *quiet* ***loud*** [site](https://x.test)")
    ).toEqual([
      { bold: false, href: null, italic: false, text: "A " },
      { bold: true, href: null, italic: false, text: "bold" },
      { bold: false, href: null, italic: false, text: " and " },
      { bold: false, href: null, italic: true, text: "quiet" },
      { bold: false, href: null, italic: false, text: " " },
      { bold: true, href: null, italic: true, text: "loud" },
      { bold: false, href: null, italic: false, text: " " },
      { bold: false, href: "https://x.test", italic: false, text: "site" },
    ]);
  });

  it("leaves plain text alone: arithmetic, dashes and unsafe links", () => {
    expect(isRich("2 * 3 * 4")).toBe(false);
    expect(isRich("- not a list")).toBe(false);
    expect(plainOf("Just words")).toBe("Just words");
    expect(runsOf("[x](javascript:alert(1))")[0]?.href ?? null).toBeNull();
  });

  it("reads bullet and numbered lines as list items", () => {
    const blocks = blocksOf("Intro\n• One\n• Two\n3. Three");
    expect(blocks.map((b) => [b.kind, b.number])).toEqual([
      ["paragraph", 0],
      ["bullet", 0],
      ["bullet", 0],
      ["number", 3],
    ]);
    expect(plainOf("• **One**\n2. Two")).toBe("• One\n2. Two");
    expect(isRich("• One")).toBe(true);
  });

  it("writes blocks back exactly as read", () => {
    const text =
      "Hello **world**, *this* is [a link](https://x.test)\n• One\n• ***Two***\n1. First\n2. Second\n\nEnd";
    expect(textOf(blocksOf(text))).toBe(text);
  });

  it("goes to a TipTap document and back unchanged", () => {
    const text =
      "Dear Jordan,\n\nThe **prints** are *on their way*.\n• Framed\n• Signed\n1. Pack\n2. Ship\nSee [the site](https://x.test)";
    const doc = docOf(text);
    expect(doc.content?.map((n) => n.type)).toEqual([
      "paragraph",
      "paragraph",
      "paragraph",
      "bulletList",
      "orderedList",
      "paragraph",
    ]);
    expect(textOfDoc(doc)).toBe(text);
  });

  it("keeps spaces outside the markers when a selection ends on one", () => {
    const doc = {
      content: [
        {
          content: [
            { marks: [{ type: "bold" }], text: "bold ", type: "text" },
            { text: "plain", type: "text" },
          ],
          type: "paragraph",
        },
      ],
      type: "doc",
    };
    expect(textOfDoc(doc)).toBe("**bold** plain");
  });
});

describe("rich text in the PNG export", () => {
  const base = {
    family: "sans-serif",
    size: 20,
    style: "normal",
    weight: "400",
  };
  const ctx = () =>
    new OffscreenCanvas(10, 10).getContext(
      "2d"
    ) as unknown as CanvasRenderingContext2D;

  it("sets each run in its own face and hangs a list item's marker", async () => {
    const { richLines } = await import(
      "../../../../src/boards/creative/richCanvas"
    );
    const lines = richLines(ctx(), "A **bold** word\n• Item", 1000, base);
    expect(lines).toHaveLength(2);
    expect(lines[0]?.segments.map((s) => [s.text, s.font])).toEqual([
      ["A ", "normal 400 20px sans-serif"],
      ["bold", "normal 700 20px sans-serif"],
      [" word", "normal 400 20px sans-serif"],
    ]);
    expect(lines[1]?.marker).toBe("•");
    expect(lines[1]?.indent).toBeGreaterThan(0);
  });

  it("wraps a long item, the marker only on its first line", async () => {
    const { richLines } = await import(
      "../../../../src/boards/creative/richCanvas"
    );
    const lines = richLines(
      ctx(),
      "1. one two three four five six seven eight",
      120,
      base
    );
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.map((l) => l.marker)).toEqual([
      "1.",
      ...lines.slice(1).map(() => ""),
    ]);
    for (const l of lines) {
      expect(l.width).toBeLessThanOrEqual(120);
    }
  });
});
