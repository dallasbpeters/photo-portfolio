import { describe, expect, it } from "vitest";
import { layIn } from "../../../../../../apps/remotion/viaskai/src/remotion/MyComp/film/src/audienceArt";
import { CARDS } from "../../../../../../apps/remotion/viaskai/src/remotion/MyComp/film/src/audienceCards";
import {
  fitSize,
  setLines,
  textWidth,
} from "../../../../../../apps/remotion/viaskai/src/remotion/MyComp/film/src/audienceText";
import { SCENES } from "../../../../../../apps/remotion/viaskai/src/remotion/MyComp/film/src/scenes3d/index.mjs";
import {
  type AudienceKey,
  DEFAULT_AUDIENCES,
} from "../../../../../../apps/remotion/viaskai/types/audiences";

const AUDIENCES = Object.keys(DEFAULT_AUDIENCES) as AudienceKey[];
const LINKED = "Sections of the draft link back to the tables they came from.";
const EVERYTHING_LINKED =
  /(every|each) (sentence|number|line|claim)s? (is )?(link|tie|trace)/i;
const CLICK = /\bclick/i;
const BROKEN = /NaN|undefined|Infinity/;
const PAINTS = /url\(#([^)]+)\)/g;

describe("the audience videos", () => {
  it.each(AUDIENCES)("gives %s four colors and four drawings", (audience) => {
    const looks = CARDS[audience];
    expect(looks).toHaveLength(4);
    expect(new Set(looks.map((look) => look.color)).size).toBe(4);
    expect(new Set(looks.map((look) => look.art)).size).toBe(4);
    expect(new Set(looks.map((look) => look.scene)).size).toBe(4);
  });

  it.each(Object.entries(SCENES))(
    "draws the %s scene whole at any moment, in any order",
    (_, draw) => {
      const win = [-500, -500, 500, 500];
      const at = (seconds: number) => draw(seconds, "a", "#000000", win);
      const settled = at(6);
      for (const seconds of [0, 0.4, 1.1, 2.3, 4]) {
        expect(at(seconds)).not.toMatch(BROKEN);
      }
      expect(at(6)).toBe(settled);
      // Everything it paints with is defined in the same drawing.
      for (const [, id] of settled.matchAll(PAINTS)) {
        expect(settled).toContain(`id="${id}"`);
      }
    }
  );

  it("keeps the dots inside the margins of the words, in straight rows", () => {
    const lay = layIn("dots", { from: 540, pad: 96, to: 1080, width: 1920 });
    expect(lay.room).toEqual({ height: 444, width: 1728 });
    expect(lay.transform).toBe("translate(96 540)");
    const flow = layIn("flow", { from: 540, pad: 96, to: 1080, width: 1920 });
    expect(flow.transform).toContain("rotate(-28)");
  });

  it("only says that sections link to tables", () => {
    const words = JSON.stringify(DEFAULT_AUDIENCES);
    expect(words).toContain(LINKED);
    expect(words).not.toMatch(EVERYTHING_LINKED);
    expect(words).not.toMatch(CLICK);
  });

  it("sets words in even lines, with no short word alone at the end", () => {
    const lines = setLines(
      "Bring your next manuscript to Pretext.",
      "head",
      112,
      1536
    );
    expect(lines).toEqual(["Bring your next", "manuscript to Pretext."]);
  });

  it("makes a headline smaller until it fits its lines", () => {
    const words =
      "Get your study written up, even if you’ve never done it before";
    const size = fitSize(words, "head", 132, 928, 4);
    const lines = setLines(words, "head", size, 928);
    expect(size).toBeLessThan(132);
    expect(lines).toHaveLength(4);
    for (const line of lines) {
      expect(textWidth(line, "head", size)).toBeLessThanOrEqual(928);
    }
  });
});
