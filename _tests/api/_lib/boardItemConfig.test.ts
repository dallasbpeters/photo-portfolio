import { describe, expect, it } from "vitest";
import {
  DRAW_TOOLS,
  parseDrawingConfig,
  parseNodeConfig,
  parseShaderConfig,
} from "../../../api/_lib/boardItemConfig.js";
import {
  parseImageConfig,
  parseTextConfig,
} from "../../../api/_lib/layerConfig.js";
import { DRAW_TOOLS as CLIENT_DRAW_TOOLS } from "../../../boards/drawing/drawing.js";
import { MAX_BUNDLE_HELD } from "../../../config/nodes/bundle.js";

/**
 * What a save keeps of a node's config.
 *
 * Everything not declared is dropped on purpose, so anything the app writes
 * for itself has to be named here or it lasts only until the next save. That
 * is how pictures dropped on a Bundle went missing on reload.
 */
describe("parseNodeConfig", () => {
  it("keeps what was uploaded onto a Bundle, pictures and clips", () => {
    expect(
      parseNodeConfig("bundle", {
        clips: ["https://example.com/c.mp4", 7],
        images: ["https://example.com/a.jpg"],
        text: "wide",
      })
    ).toEqual({
      clips: ["https://example.com/c.mp4"],
      images: ["https://example.com/a.jpg"],
      text: "wide",
    });
  });

  it("caps a Bundle's held lists at what the node allows", () => {
    const many = Array.from(
      { length: MAX_BUNDLE_HELD + 5 },
      (_, i) => `https://example.com/${i}.jpg`
    );
    const kept = parseNodeConfig("bundle", { images: many });
    expect(kept?.images).toHaveLength(MAX_BUNDLE_HELD);
  });

  it("keeps held lists only on a Bundle", () => {
    expect(
      parseNodeConfig("prompt", { images: ["https://example.com/a.jpg"] })
    ).toEqual({});
  });

  it("keeps a Clip node's file and name", () => {
    expect(
      parseNodeConfig("clip", {
        clipUrl: "https://example.com/c.mp4",
        name: "take 3.mov",
      })
    ).toEqual({ clipUrl: "https://example.com/c.mp4", name: "take 3.mov" });
  });
});

describe("parseDrawingConfig", () => {
  it("keeps every shape the board can draw (all but the mask brush)", () => {
    for (const tool of CLIENT_DRAW_TOOLS.filter((t) => t !== "mask")) {
      expect(DRAW_TOOLS.has(tool)).toBe(true);
    }
  });

  it("keeps a star's points and depth, and a line's ends", () => {
    expect(
      parseDrawingConfig({
        innerRatio: 2,
        sides: 40.4,
        stroke: "#000",
        strokeWidth: 3,
        tool: "star",
      })
    ).toMatchObject({ innerRatio: 0.95, sides: 24, tool: "star" });
    expect(
      parseDrawingConfig({
        points: [
          { x: 0, y: 1 },
          { x: 1, y: 0 },
        ],
        stroke: "#000",
        strokeWidth: 3,
        tool: "arrow",
      })?.points
    ).toHaveLength(2);
  });

  it("keeps a border's sides and a Studio picture fill", () => {
    const kept = parseDrawingConfig({
      borderSides: ["bottom", "sideways", "top"],
      fillImage: "https://blob.example/fill.png",
      stroke: "#2f7cf6",
      strokeWidth: 24,
      studio: {
        size: { h: 396, w: 1584 },
        tool: "gradient",
        values: { angle: 90 },
      },
      tool: "rect",
    });
    expect(kept).toMatchObject({
      borderSides: ["top", "bottom"],
      fillImage: "https://blob.example/fill.png",
      studio: { tool: "gradient" },
    });
    // No border sides at all is kept (the border is off), and a fill that
    // isn't an https address is dropped with its recipe.
    const bare = parseDrawingConfig({
      borderSides: [],
      fillImage: "javascript:alert(1)",
      stroke: "#000",
      strokeWidth: 2,
      studio: { size: { h: 1, w: 1 }, tool: "gradient", values: {} },
      tool: "rect",
    });
    expect(bare?.borderSides).toEqual([]);
    expect(bare?.fillImage).toBeUndefined();
    expect(bare?.studio).toBeUndefined();
  });
});

describe("parseDrawingConfig vector outlines", () => {
  it("keeps an outlined path and the box it was drawn in", () => {
    const config = parseDrawingConfig({
      d: "M1.5 2L3 4Q5 6 7 8C1 2 3 4 5 6Z",
      fill: "#112233",
      stroke: "#00000000",
      strokeWidth: 0,
      tool: "vector",
      viewHeight: 120,
      viewWidth: 420,
    });
    expect(config).toMatchObject({
      d: "M1.5 2L3 4Q5 6 7 8C1 2 3 4 5 6Z",
      tool: "vector",
      viewHeight: 120,
      viewWidth: 420,
    });
  });

  it("refuses a path with anything but outline commands and numbers", () => {
    expect(
      parseDrawingConfig({
        d: "M0 0<script>",
        stroke: "#000",
        strokeWidth: 0,
        tool: "vector",
      })
    ).toBeNull();
  });
});

describe("parseImageConfig", () => {
  it("preserves bound paints across repeated saves and reloads", () => {
    const paint =
      "var(--kit-board-86753090-1912-4050-80e0-ee06f5c99ad8-a80, #11447780)";
    const picture = parseImageConfig({ tint: paint });
    expect(parseImageConfig(picture)?.tint).toBe(paint);
    const shape = parseDrawingConfig({
      fill: paint,
      stroke: paint,
      tool: "rect",
    });
    expect(parseDrawingConfig(shape)).toMatchObject({
      fill: paint,
      stroke: paint,
    });
  });
  it("keeps a picture's corner radius and nothing else", () => {
    expect(parseImageConfig({ radius: 24, script: "x" })).toEqual({
      radius: 24,
    });
    expect(parseImageConfig({ radius: 0 })).toBeNull();
    expect(parseImageConfig(null)).toBeNull();
  });
  it("keeps a brand logo's link, its ground and Auto", () => {
    const kitLogo = { auto: true, ground: "dark", kitId: "acme" };
    expect(parseImageConfig({ kitLogo })).toEqual({ kitLogo });
    expect(
      parseImageConfig({ kitLogo: { ground: "light", kitId: "acme" } })
    ).toEqual({ kitLogo: { ground: "light", kitId: "acme" } });
    expect(
      parseImageConfig({ kitLogo: { ground: "grey", kitId: "acme" } })
    ).toBeNull();
  });
});

describe("a picture's and text layer's own settings", () => {
  it("keeps opacity below 1 on pictures and text", () => {
    expect(parseImageConfig({ opacity: 0.4 })).toEqual({ opacity: 0.4 });
    expect(parseImageConfig({ position: "top-left" })).toEqual({
      position: "top-left",
    });
    expect(parseImageConfig({ position: "sideways" })).toBeNull();
    expect(parseTextConfig({ opacity: 0.25, script: "x" })).toEqual({
      opacity: 0.25,
    });
    expect(parseTextConfig({ opacity: 1 })).toBeNull();
    expect(parseTextConfig({ opacity: -3 })).toEqual({ opacity: 0 });
  });

  it("keeps how a Studio picture was made, cleaned", () => {
    const kept = parseImageConfig({
      studio: {
        image: "javascript:alert(1)",
        size: { h: 1080, w: 1080 },
        tool: "mosaic",
        values: { bad: { nested: true }, color: "remap", columns: 48 },
      },
    });
    expect(kept).toEqual({
      studio: {
        image: null,
        size: { h: 1080, w: 1080 },
        tool: "mosaic",
        values: { color: "remap", columns: 48 },
      },
    });
    expect(parseImageConfig({ studio: { tool: "Bad Tool!" } })).toBeNull();
  });
});

describe("parseShaderConfig", () => {
  const layers = [{ id: "a", name: "Dithering", props: {} }];

  it("keeps how a wired picture fills the shader", () => {
    expect(parseShaderConfig({ imageFit: "cover", layers })).toMatchObject({
      imageFit: "cover",
    });
    expect(
      parseShaderConfig({ imageFit: "stretch", layers })
    ).not.toHaveProperty("imageFit");
  });

  it("keeps an empty stack set to Cover, and drops one with nothing", () => {
    expect(parseShaderConfig({ imageFit: "cover", layers: [] })).toEqual({
      imageFit: "cover",
      layers: [],
    });
    expect(parseShaderConfig({ layers: [] })).toBeNull();
  });
});

describe("parseImageConfig filter layers", () => {
  const filter = { id: "wind-grain", values: {} };
  const filterLayer = { box: { h: 200, w: 300, x: -40, y: 0 }, of: "pic-1" };

  it("keeps a filter layer's link to its picture", () => {
    expect(parseImageConfig({ filter, filterLayer })).toMatchObject({
      filterLayer,
    });
  });

  it("drops a link with no filter, or one that isn't a real box", () => {
    expect(parseImageConfig({ filterLayer })).toBeNull();
    expect(
      parseImageConfig({
        filter,
        filterLayer: { ...filterLayer, box: { ...filterLayer.box, w: 0 } },
      })
    ).not.toHaveProperty("filterLayer");
    expect(
      parseImageConfig({ filter, filterLayer: { ...filterLayer, of: "../x" } })
    ).not.toHaveProperty("filterLayer");
  });
});
