import { describe, expect, it } from "vitest";
import { contoursTool } from "../../../../../src/boards/studio/generators/contours";
import {
  packCircles,
  packingTool,
} from "../../../../../src/boards/studio/generators/packing";
import { radialTool } from "../../../../../src/boards/studio/generators/radial";
import {
  bend,
  mix,
  shapesOf,
  shapesTool,
} from "../../../../../src/boards/studio/generators/shapes";
import { tilesTool } from "../../../../../src/boards/studio/generators/tiles";
import { warpGridTool } from "../../../../../src/boards/studio/generators/warpGrid";
import { defaultsOf } from "../../../../../src/boards/studio/tools";
import type { ImageTool } from "../../../../../src/boards/studio/types";

const ctx = {
  height: 300,
  image: null,
  palette: ["#112233", "#445566", "#778899"],
  width: 400,
};

/** Numbers in path data. */
const NUMBERS = /-?\d+(\.\d+)?/g;

/** A color whose alpha is 0. */
const CLEAR = /00$/;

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

  it("draws one shape per circle, in the chosen colors", () => {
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
  it("lays one motif in every square, as one path per color", () => {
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

describe("Shapes", () => {
  const centres = (v: Record<string, unknown>) =>
    shapesOf(values(shapesTool, v), ctx).map((p) =>
      p.t === "path" && p.m ? [p.m[4] ?? 0, p.m[5] ?? 0] : [0, 0]
    );

  it("draws as many copies as asked, each turned a step on", () => {
    const prims = shapesOf(values(shapesTool, { count: 30, twist: 10 }), ctx);
    expect(prims).toHaveLength(30);
    const angle = (i: number) => {
      const p = prims[i];
      return p?.t === "path" && p.m ? Math.atan2(p.m[1] ?? 0, p.m[0] ?? 1) : 0;
    };
    expect(((angle(1) - angle(0)) * 180) / Math.PI).toBeCloseTo(10, 5);
  });

  it("swings the path to the sides by the amplitude", () => {
    const flat = centres({ amplitude: 0, count: 21, path: "line" });
    const wavy = centres({ amplitude: 80, count: 21, path: "line" });
    expect(new Set(flat.map(([, y]) => y.toFixed(3))).size).toBe(1);
    expect(new Set(wavy.map(([, y]) => y.toFixed(3))).size).toBeGreaterThan(5);
  });

  it("turns the whole path by the direction", () => {
    const down = centres({ count: 11, direction: 90, path: "line" });
    expect(new Set(down.map(([x]) => x.toFixed(3))).size).toBe(1);
  });

  it("stacks every copy on one point", () => {
    const stack = centres({ count: 12, path: "centre" });
    expect(new Set(stack.map(([x, y]) => `${x},${y}`)).size).toBe(1);
  });
});

describe("Shapes curves and depth", () => {
  it("bends evenly at 0, holds back above, rushes below", () => {
    expect(bend(0.5, 0)).toBeCloseTo(0.5);
    expect(bend(0.5, 0.8)).toBeLessThan(0.5);
    expect(bend(0.5, -0.8)).toBeGreaterThan(0.5);
    for (const c of [-1, -0.3, 0, 0.4, 1]) {
      expect(bend(0, c)).toBeCloseTo(0);
      expect(bend(1, c)).toBeCloseTo(1);
    }
  });

  it("mixes colors", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
  });

  it("stacks depth layers behind every copy", () => {
    const flat = shapesOf(values(shapesTool, { count: 5, depth: 0 }), ctx);
    const deep = shapesOf(values(shapesTool, { count: 5, depth: 6 }), ctx);
    expect(flat).toHaveLength(5);
    expect(deep).toHaveLength(5 * 7);
  });

  it("fades from the start opacity to the end", () => {
    const prims = shapesOf(
      values(shapesTool, { count: 3, opacityFrom: 100, opacityTo: 0 }),
      ctx
    );
    const last = prims.at(-1);
    expect(last?.t === "path" ? last.fill : "").toMatch(CLEAR);
  });
});

describe("Shapes instances", () => {
  const paths = (more: Record<string, unknown>) =>
    shapesOf(values(shapesTool, { count: 10, twist: 0, ...more }), ctx);
  const lines = (more: Record<string, unknown>) =>
    paths(more).filter((p) => p.t === "path" && p.stroke && !p.m);
  const segments = (more: Record<string, unknown>) =>
    lines(more).reduce(
      (n, p) => n + (p.t === "path" ? (p.d.match(/M/g) ?? []).length : 0),
      0
    );

  it("connects the copies in a chain, a loop, to the centre and as a web", () => {
    expect(segments({ connect: "chain" })).toBe(9);
    expect(segments({ connect: "loop" })).toBe(10);
    expect(segments({ connect: "centre" })).toBe(10);
    expect(segments({ connect: "web", skip: 3 })).toBe(10);
    expect(lines({ connect: "none" })).toHaveLength(0);
  });

  it("draws the lines behind the shapes unless asked otherwise", () => {
    const behind = paths({ connect: "chain" });
    expect(behind[0]?.t === "path" && behind[0].m).toBeFalsy();
    const last = paths({ connect: "chain", connectFront: true }).at(-1);
    expect(last?.t === "path" && last.m).toBeFalsy();
  });

  it("repeats the set round the centre, and mirrors it", () => {
    const shapes = (more: Record<string, unknown>) =>
      paths(more).filter((p) => p.t === "path" && p.m).length;
    expect(shapes({ symmetry: 4 })).toBe(40);
    expect(shapes({ mirror: true, symmetry: 3 })).toBe(60);
  });

  it("turns each copy toward the centre", () => {
    const ring = paths({ face: "centre", path: "ring", rotation: 0 });
    for (const p of ring) {
      if (p.t !== "path" || !p.m) {
        continue;
      }
      const [a = 1, b = 0, , , x = 0, y = 0] = p.m;
      const facing = Math.atan2(b, a);
      const toCentre = Math.atan2(ctx.height / 2 - y, ctx.width / 2 - x);
      expect(Math.cos(facing - toCentre)).toBeCloseTo(1, 3);
    }
  });

  it("mirrors every other copy", () => {
    const flips = paths({ alternate: "mirror", rotation: 0 })
      .filter((p) => p.t === "path" && p.m)
      .map((p) => (p.t === "path" && p.m ? Math.sign(p.m[0] ?? 1) : 0));
    expect(flips.slice(0, 4)).toEqual([1, -1, 1, -1]);
  });
});

describe("Shapes text", () => {
  it("sets the text in the chosen face, whole or one letter per copy", async () => {
    const { fontReady } = await import(
      "../../../../../src/boards/studio/generators/vectorType"
    );
    expect(await fontReady("DM Sans", 800)).not.toBeNull();
    const whole = shapesOf(
      values(shapesTool, { count: 4, shape: "text", text: "AB", twist: 0 }),
      ctx
    );
    const ds = whole.map((p) => (p.t === "path" ? p.d : ""));
    expect(ds.every((d) => d.length > 20)).toBe(true);
    expect(new Set(ds).size).toBe(1);
    const each = shapesOf(
      values(shapesTool, {
        count: 4,
        letters: "each",
        shape: "text",
        text: "AB",
        twist: 0,
      }),
      ctx
    ).map((p) => (p.t === "path" ? p.d : ""));
    expect(each[0]).toBe(each[2]);
    expect(each[0]).not.toBe(each[1]);
  });

  it("sizes the text by its own setting", async () => {
    const { fontReady } = await import(
      "../../../../../src/boards/studio/generators/vectorType"
    );
    await fontReady("DM Sans", 800);
    const width = (textSize: number) => {
      const [p] = shapesOf(
        values(shapesTool, { count: 1, shape: "text", text: "W", textSize }),
        ctx
      );
      const xs = (p?.t === "path" ? p.d : "")
        .match(NUMBERS)
        ?.filter((_, i) => i % 2 === 0)
        .map(Number) ?? [0];
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(width(200)).toBeGreaterThan(width(100) * 1.8);
  });
});
