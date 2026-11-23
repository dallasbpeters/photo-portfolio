import { describe, expect, it } from "vitest";
import { defaultsOf } from "../tools";
import type { ImageTool } from "../types";
import { contoursTool } from "./contours";
import { packCircles, packingTool } from "./packing";
import { radialTool } from "./radial";
import { tilesTool } from "./tiles";
import { warpGridTool } from "./warpGrid";

const ctx = {
  height: 300,
  image: null,
  palette: ["#112233", "#445566", "#778899"],
  width: 400,
};

const parse = (svg: string) =>
  new DOMParser().parseFromString(svg, "image/svg+xml");

const values = (tool: ImageTool, more: Record<string, unknown> = {}) => ({
  ...defaultsOf(tool.params),
  seed: 7,
  ...more,
});

describe("Packing", () => {
  it("fits circles that neither touch nor cross the edge", () => {
    const v = values(packingTool, { count: 400, gap: 1 });
    const circles = packCircles(v, ctx);
    expect(circles.length).toBeGreaterThan(100);
    const gap = (1 * Math.min(ctx.width, ctx.height)) / 100 / 2;
    for (const [i, a] of circles.entries()) {
      expect(a.x - a.r).toBeGreaterThanOrEqual(-1e-6);
      expect(a.y - a.r).toBeGreaterThanOrEqual(-1e-6);
      expect(a.x + a.r).toBeLessThanOrEqual(ctx.width + 1e-6);
      expect(a.y + a.r).toBeLessThanOrEqual(ctx.height + 1e-6);
      for (const b of circles.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(
          a.r + b.r + gap - 1e-6
        );
      }
    }
  });

  it("draws one shape per circle, in the chosen colours", () => {
    const v = values(packingTool, { count: 120, fill: false });
    const doc = parse(packingTool.render(v, ctx));
    expect(doc.querySelectorAll("circle")).toHaveLength(
      packCircles(v, ctx).length
    );
    for (const c of doc.querySelectorAll("circle")) {
      expect(ctx.palette).toContain(c.getAttribute("fill"));
    }
  });
});

describe("Tiles", () => {
  it("lays one motif in every square, as one path per colour", () => {
    const v = values(tilesTool, { cells: 8, fill: false, mode: "triangles" });
    const doc = parse(tilesTool.render(v, ctx));
    const paths = [...doc.querySelectorAll("path")];
    expect(paths.length).toBeLessThanOrEqual(ctx.palette.length);
    const triangles = paths
      .map((p) => (p.getAttribute("d")?.match(/Z/g) ?? []).length)
      .reduce((a, b) => a + b, 0);
    // 8 across at 50 each: 6 rows cover 300.
    expect(triangles).toBe(8 * 6);
  });

  it("is a regular pattern with no randomness", () => {
    const one = tilesTool.render(
      values(tilesTool, { chance: 0, seed: 1 }),
      ctx
    );
    const two = tilesTool.render(
      values(tilesTool, { chance: 0, seed: 2 }),
      ctx
    );
    expect(one).toBe(two);
  });
});

describe("Contours", () => {
  it("draws its lines, heavier every nth", () => {
    const v = values(contoursTool, { every: 4, fill: false, levels: 12 });
    const doc = parse(contoursTool.render(v, ctx));
    const widths = new Set(
      [...doc.querySelectorAll("path")].map((p) =>
        Number(p.getAttribute("stroke-width"))
      )
    );
    expect(widths.size).toBe(2);
  });

  it("stretches the surface so the outer heights have lines too", () => {
    const v = values(contoursTool, { every: 0, fill: false, levels: 4 });
    const d = parse(contoursTool.render(v, ctx))
      .querySelector("path")
      ?.getAttribute("d");
    // Three heights, each crossing the piece somewhere.
    expect(d?.length ?? 0).toBeGreaterThan(300);
  });
});

describe("Warp Grid", () => {
  it("leaves the grid straight at no strength", () => {
    const v = values(warpGridTool, { cells: 4, fill: false, strength: 0 });
    const d =
      parse(warpGridTool.render(v, ctx))
        .querySelector("path")
        ?.getAttribute("d") ?? "";
    const first = d.split("M")[1] ?? "";
    const ys = new Set(first.split("L").map((p) => p.trim().split(" ")[1]));
    expect(ys.size).toBe(1);
  });

  it("swells the dots under a lens", () => {
    const v = values(warpGridTool, { cells: 10, fill: false, pattern: "dots" });
    const radii = [
      ...parse(warpGridTool.render(v, ctx)).querySelectorAll("circle"),
    ].map((c) => Number(c.getAttribute("r")));
    expect(Math.max(...radii)).toBeGreaterThan(Math.min(...radii) * 1.3);
  });
});

describe("Radial sunflower", () => {
  it("draws as many seeds as asked", () => {
    const v = values(radialTool, {
      fill: false,
      mode: "sunflower",
      seeds: 250,
    });
    expect(
      parse(radialTool.render(v, ctx)).querySelectorAll("circle")
    ).toHaveLength(250);
  });
});
