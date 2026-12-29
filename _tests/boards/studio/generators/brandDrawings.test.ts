import { describe, expect, it } from "vitest";
import {
  DRAWINGS,
  drawingShapes,
} from "../../../../boards/studio/generators/brandDrawingShapes";
import {
  brandDrawingsTool,
  groupsOf,
  tilesOf,
} from "../../../../boards/studio/generators/brandDrawings";
import { kitDrawingSvg } from "../../../../boards/studio/generators/kitDrawingSvg";
import { defaultsOf } from "../../../../boards/studio/tools";

const ctx = {
  height: 600,
  image: null,
  palette: ["#2b46d6", "#121210"],
  width: 600,
};
const card = defaultsOf(brandDrawingsTool.params);
const count = (kind: string, t: string) =>
  drawingShapes(kind as never, { ...card, drawing: kind }, 1).filter(
    (s) => s.t === t
  ).length;

/**
 * Untouched, each drawing is the Data Card's: the same number of shapes the
 * card draws with its defaults (Amount 5, Numbers 10, 20, 70, Shuffle 1).
 */
describe("Brand Drawings, as on the card", () => {
  it("draws Flow Lines as three lines a row per Amount: 15 by 15", () => {
    expect(count("flow", "line")).toBe(225);
  });

  it("fills 10 of each 100 dots in a 5 by 5 Dot Grid, as the card rounds it", () => {
    const dots = drawingShapes("dots", { ...card, drawing: "dots" }, 1);
    expect(dots).toHaveLength(25);
    expect(dots.filter((d) => d.fill === "accent")).toHaveLength(3);
  });

  it("joins 10 Network points, each to its 2 nearest, one in the accent", () => {
    const net = drawingShapes("network", { ...card, drawing: "network" }, 1);
    expect(net.filter((s) => s.t === "line")).toHaveLength(20);
    expect(net.filter((s) => s.t === "circle")).toHaveLength(10);
    expect(net.filter((s) => s.fill === "accent")).toHaveLength(1);
  });

  it("stacks 5 Layers with an arrow, 3 Bubbles, one Steps shape and 5 Target rings", () => {
    expect(count("layers", "poly")).toBe(6);
    expect(count("layers", "line")).toBe(1);
    expect(count("bubbles", "circle")).toBe(3);
    expect(count("steps", "poly")).toBe(1);
    expect(count("target", "circle")).toBe(6);
  });

  it("lists the guide's seven drawings first, in its order", () => {
    expect(DRAWINGS.slice(0, 7).map((d) => d.label)).toEqual([
      "Flow Lines",
      "Dot Grid",
      "Network",
      "Layers",
      "Bubbles",
      "Steps",
      "Target",
    ]);
  });
});

describe("Brand Drawings, repeated", () => {
  it("makes one tile per place across and down", () => {
    expect(tilesOf({ ...card, cols: 3, rows: 2 }, ctx)).toHaveLength(6);
  });

  it("adds a tile to each shifted row so a brick repeat reaches both edges", () => {
    const tiles = tilesOf({ ...card, cols: 3, rows: 2, stagger: "rows" }, ctx);
    expect(tiles).toHaveLength(7);
    expect(tiles.some((t) => t.x < 0)).toBe(true);
  });

  it("crops each tile on its own, and draws one path per look without the crop", () => {
    const v = { ...card, cols: 2, drawing: "target", rows: 2 };
    expect(new Set(groupsOf(v, ctx).map((g) => g.clip)).size).toBe(4);
    expect(groupsOf({ ...v, clip: false }, ctx)).toHaveLength(2);
  });

  it("keeps line widths in pixels however big the drawing is", () => {
    const small = groupsOf({ ...card, lineWidth: 3, scale: 20 }, ctx);
    expect(small.every((g) => g.width === 3)).toBe(true);
  });

  it("flips every other tile without changing what is drawn in it", () => {
    const v = { ...card, cols: 2, drawing: "steps", rows: 1 };
    const plain = brandDrawingsTool.render(v, ctx);
    const flipped = brandDrawingsTool.render({ ...v, flip: "across" }, ctx);
    expect(flipped).not.toBe(plain);
    expect(flipped.match(/<path/g)).toHaveLength(
      plain.match(/<path/g)?.length ?? 0
    );
  });

  it("dashes lines the way the card does", () => {
    const svg = brandDrawingsTool.render(
      { ...card, lineStyle: "dashed", lineWidth: 2 },
      ctx
    );
    expect(svg).toContain('stroke-dasharray="10 8"');
  });
});

describe("a drawing saved to a kit", () => {
  it("draws from its recipe the same SVG the Studio made", () => {
    const values = {
      ...card,
      accentColor: "#e3c51f",
      cols: 3,
      drawing: "network",
      lineColor: "#121210",
      rows: 2,
      seed: 7,
    };
    const made = brandDrawingsTool.render(values, ctx);
    const saved = kitDrawingSvg({
      drawing: "network",
      id: "d1",
      name: "Sources band",
      size: { h: 600, w: 600 },
      values: values as Record<string, boolean | number | string>,
    });
    expect(saved).toBe(made);
  });
});

/** The rest of the card's drawings, Rings to Barcode (brandDrawingCardArt.ts). */
const NAN = /NaN|Infinity|undefined/;

describe("Brand Drawings, every card drawing", () => {
  it("lists every drawing the Data Card makes", () => {
    expect(DRAWINGS.map((d) => d.value)).toEqual(
      expect.arrayContaining(["rings", "cloud", "barcode", "radar", "tiles"])
    );
    expect(DRAWINGS).toHaveLength(41);
  });

  it.each(DRAWINGS.map((d) => d.value))("draws %s as a clean SVG", (kind) => {
    const svg = brandDrawingsTool.render({ ...card, drawing: kind }, ctx);
    expect(svg).toContain("<path");
    expect(svg).not.toMatch(NAN);
  });

  it("draws as many Rings as numbers, biggest first", () => {
    expect(count("rings", "circle")).toBe(3);
  });

  it("cuts a lone number's Donut into its share and the rest", () => {
    const parts = drawingShapes(
      "donut",
      { ...card, cardNumbers: "64", drawing: "donut" },
      1
    );
    expect(parts.map((p) => p.stroke)).toEqual(["accent", "line"]);
  });

  it("paints Cloud's squares in its own colors when set", () => {
    const groups = groupsOf(
      { ...card, cloudColors: "#ff0000,#00ff00", drawing: "cloud" },
      ctx
    );
    const fills = new Set(groups.map((g) => g.fill));
    expect([...fills].every((f) => f === "#ff0000" || f === "#00ff00")).toBe(
      true
    );
  });

  it("keeps a Gauge's fill solid when the lines are dashed", () => {
    const groups = groupsOf(
      { ...card, cardNumbers: "50", drawing: "gauge", lineStyle: "dashed" },
      ctx
    );
    // The fill is 8 of the square's 100: 48px wide in a 600px picture.
    const thick = groups.find((g) => g.width > 20);
    expect(thick?.dash).toBeNull();
    expect(groups.some((g) => g.dash !== null)).toBe(true);
  });
});
