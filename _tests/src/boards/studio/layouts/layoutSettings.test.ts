import { beforeAll, describe, expect, it } from "vitest";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import { MORE_LAYOUTS } from "../../../../../src/boards/studio/layouts/moreLayouts";
import {
  SOCIAL_LAYOUTS,
  socialLayoutsTool as tool,
} from "../../../../../src/boards/studio/layouts/socialLayouts";
import {
  DEFAULT_PALETTE,
  defaultsOf,
} from "../../../../../src/boards/studio/tools";

/**
 * Every social layout answers every setting: more than one photo (in a grid
 * whose columns and gap can be set), the body size, and the text position.
 * Each check draws the layout twice, a setting apart, and wants a change.
 */

const picture = (color: string) => {
  const c = document.createElement("canvas");
  c.width = 400;
  c.height = 300;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  g.fillStyle = color;
  g.fillRect(0, 0, 400, 300);
  return c as unknown as HTMLImageElement;
};

const LAYOUTS = [...SOCIAL_LAYOUTS, ...MORE_LAYOUTS];
const SIZE = { height: 1080, palette: DEFAULT_PALETTE, width: 1080 };
const WORDS = {
  body: "Shot at first light on the north shore, the morning the fog lifted.",
  headline: "Low tide on the lake",
  kicker: "From the archive",
};

describe("social layout settings", () => {
  const four = {
    ...SIZE,
    image: picture("#cc3333"),
    images: [picture("#33cc33"), picture("#3333cc"), picture("#cccc33")],
  };
  const none = { ...SIZE, image: null, images: [] };
  const draw = (layout: string, more: object, ctx: object) =>
    tool.render(
      { ...defaultsOf(tool.params), ...WORDS, layout, ...more } as never,
      ctx as never
    );

  beforeAll(async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
  });

  it("shows every photo, in a grid its columns and gap change", () => {
    for (const { id } of LAYOUTS) {
      const svg = draw(id, {}, four);
      expect((svg.match(/<image /g) ?? []).length, id).toBeGreaterThanOrEqual(
        4
      );
      const columns = [1, 4].map((gridCols) => draw(id, { gridCols }, four));
      expect(
        columns.some((s) => s !== svg),
        `${id} columns`
      ).toBe(true);
      expect(draw(id, { picGap: 55 }, four), `${id} gap`).not.toBe(svg);
    }
  });

  it("sets the body at the size asked for", () => {
    for (const { id } of LAYOUTS) {
      expect(draw(id, { bodyPx: 60 }, none), id).not.toBe(draw(id, {}, none));
    }
  });

  it("moves the words where Text position says", () => {
    for (const { id } of LAYOUTS) {
      const places = ["top", "middle", "bottom"].map((textPos) =>
        draw(id, { textPos }, none)
      );
      expect(new Set(places).size, id).toBeGreaterThan(1);
    }
  });
});
