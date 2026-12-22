import { expect, it } from "vitest";
import { MAX_LOGOS } from "../../../../../config/brandKit.js";
import {
  logoTypeName,
  logoTypeStill,
  logoTypeTool,
  withoutDot,
} from "../../../../../src/boards/studio/generators/logoType";
import {
  fontReady,
  outlineFontFor,
} from "../../../../../src/boards/studio/generators/vectorType";
import { withNewLogo } from "../../../../../src/boards/studio/KitLogoButton";
import { defaultsOf } from "../../../../../src/boards/studio/tools";
import type { StudioValues } from "../../../../../src/boards/studio/types";

/** What an SVG with live text or a font in it would hold. */
const LIVE_TEXT = /font|<style/;
const HEX_FILL = /^#[0-9a-f]{6}$/i;
/** A path that ends closed. */
const CLOSED = /[zZ]$/;
/** A number with more than two decimal places. */
const FLOAT_DUST = /\d\.\d{3,}/;
/** The width in a logo's viewBox. */
const VIEWBOX_WIDTH = /viewBox="[^ ]+ [^ ]+ ([^ ]+)/;
/** How far the first word starts pushed toward the second. */
const SLIDE_FROM =
  /vsk\w*-via-out \{ from \{ transform: translateX\(([\d.]+)px\)/;

it("names logo type saves for their typefaces and colors", () => {
  const values = {
    ...defaultsOf(logoTypeTool.params),
    bracketColor: "#1a2b3c",
    leadFont: "DM Serif Display",
    restFont: "Manrope",
    restInk: "#f0e1d2",
  };
  expect(
    logoTypeName(values, {
      palette: ["#00ab8c", "#020402"],
    })
  ).toBe("DM Serif Display + Manrope · #1A2B3C + #00AB8C + #F0E1D2");
});

it("uses the brand typeface and palette when picks are automatic", () => {
  const values = defaultsOf(logoTypeTool.params);
  expect(
    logoTypeName(values, {
      brand: { headFont: "Public Sans" },
      palette: ["#345678", "#112233"],
    })
  ).toBe("Public Sans · #345678");
});

it("draws the bracketed word, its brackets and the rest as outlines", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const values = {
    ...defaultsOf(logoTypeTool.params),
    bracketColor: "#00ab8c",
    ink: "#020402",
  };
  const svg = logoTypeTool.render(values, {
    height: 300,
    image: null,
    palette: ["#00ab8c", "#020402"],
    width: 900,
  });
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const paths = [...doc.querySelectorAll("path")];
  // Two brackets, then each letter its own shape: v i a s k a i.
  expect(paths).toHaveLength(9);
  expect(paths[0]?.getAttribute("fill")).toBe("#00ab8c");
  expect(paths[1]?.getAttribute("fill")).toBe("#00ab8c");
  expect(paths[0]?.getAttribute("d")?.match(/M/g)).toHaveLength(3);
  expect(
    paths.slice(2).every((p) => p.getAttribute("fill") === "#020402")
  ).toBe(true);
  expect(doc.querySelector("title")?.textContent).toBe("viaskai");
  expect(doc.documentElement.getAttribute("viewBox")).toBeTruthy();
});

it("leaves the brackets out when they are turned off", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const svg = logoTypeTool.render(
    { ...defaultsOf(logoTypeTool.params), brackets: false },
    { height: 300, image: null, palette: ["#00ab8c"], width: 900 }
  );
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  expect(doc.querySelectorAll("path")).toHaveLength(7);
});

it("plays as the animated logo with clouds in the second word", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const values = { ...defaultsOf(logoTypeTool.params), clouds: true };
  const ctx = { height: 300, image: null, palette: ["#00ab8c"], width: 900 };
  // The first draw asks for the cloud pictures; the next one has them.
  logoTypeTool.render(values, ctx);
  await import("../../../../../scripts/viaskai-logo/clouds.mjs");
  await new Promise((done) => setTimeout(done, 50));
  const svg = logoTypeTool.render(values, ctx);
  expect(svg).toContain("data-viaskai-reveal");
  expect(svg).toContain("data:image/webp");
  // The words slide apart without crossing: the slide fits this logo's
  // size, not the bigger logo the animation was first made for.
  const slide = Number(svg.match(SLIDE_FROM)?.[1]);
  expect(slide).toBeGreaterThan(0);
  expect(slide).toBeLessThan(18);
});

it("keeps a still logo, ready to be the animated one's source", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const values = { ...defaultsOf(logoTypeTool.params), restInk: "#ff0000" };
  const ctx = { palette: ["#00ab8c", "#020402"] };
  expect(logoTypeStill(values, ctx)).toContain("#ff0000");
  const main = logoTypeStill(values, ctx, true) ?? "";
  expect(main).not.toContain("#ff0000");
  expect(main).not.toContain("<style");
});

it("adds a logo to the kit under a name of its own, and refuses a full kit", () => {
  const logo = (label: string) => ({
    clearSpace: 0.25,
    label,
    minWidth: 80,
    rules: "",
    url: `https://x.test/${label}.svg`,
  });
  const next = withNewLogo(
    [logo("Logo type")],
    "Logo type",
    "https://x.test/n.svg"
  );
  expect(next.map((l) => l.label)).toEqual(["Logo type", "Logo type 2"]);
  const full = Array.from({ length: MAX_LOGOS }, (_, i) => logo(`L${i}`));
  expect(() => withNewLogo(full, "Logo type", "u")).toThrow(
    `holds ${MAX_LOGOS} logos`
  );
  const first = withNewLogo(
    [logo("Old")],
    "Logo type",
    "https://x.test/m.svg",
    true
  );
  expect(first.map((l) => l.label)).toEqual(["Logo type", "Old"]);
});

const VIEW_WIDTH = /viewBox="[^ ]+ [^ ]+ ([^ ]+)/;

it("widens the space inside the brackets", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const ctx = { palette: ["#00ab8c"] };
  const width = (bracketSpace: number) => {
    const svg =
      logoTypeStill(
        { ...defaultsOf(logoTypeTool.params), bracketSpace },
        ctx
      ) ?? "";
    return Number(svg.match(VIEW_WIDTH)?.[1]);
  };
  expect(width(30)).toBeGreaterThan(width(6));
});

it("sets the brackets by the letters' ink, so 0 closes the gap", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const host = document.createElement("div");
  host.innerHTML =
    logoTypeStill(
      { ...defaultsOf(logoTypeTool.params), bracketSpace: 0 },
      { palette: ["#00ab8c"] }
    ) ?? "";
  document.body.append(host);
  const paths = [...host.querySelectorAll<SVGPathElement>("path")];
  const box = (n: number) => paths[n]?.getBBox() as DOMRect;
  // "[" ends where its arms end; the v starts there. The a ends where "]" starts.
  expect(box(2).x - (box(0).x + box(0).width)).toBeCloseTo(0, 0);
  expect(box(1).x - (box(4).x + box(4).width)).toBeCloseTo(0, 0);
  host.remove();
});

it("draws the bracketed i without its dot, as the logo has it", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const ctx = { palette: ["#00ab8c"] };
  // The i is the fourth shape: two brackets, v, then i. A dot is a contour.
  const contours = (dotlessI: boolean) => {
    const svg =
      logoTypeStill({ ...defaultsOf(logoTypeTool.params), dotlessI }, ctx) ??
      "";
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    return doc.querySelectorAll("path")[3]?.getAttribute("d")?.match(/M/g)
      ?.length;
  };
  expect(contours(false)).toBe(2);
  expect(contours(true)).toBe(1);
});

it("is shapes only, grouped by part of the name, with the name for a screen reader", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const svg = logoTypeTool.render(
    {
      ...defaultsOf(logoTypeTool.params),
      before: "pre",
      before2: "tex",
      ground: true,
      lead: "a&b",
      rest: "<c>",
    },
    { height: 300, image: null, palette: ["#00ab8c", "#020402"], width: 900 }
  );
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  // A name with an & or a < in it is still a file that opens.
  expect(doc.querySelector("parsererror")).toBeNull();
  // No live text and no font: the letters are outlines that draw anywhere.
  const tags = new Set([...doc.querySelectorAll("*")].map((el) => el.tagName));
  expect([...tags].sort()).toEqual(["g", "path", "rect", "svg", "title"]);
  expect(svg).not.toMatch(LIVE_TEXT);
  const root = doc.documentElement;
  expect(root.getAttribute("role")).toBe("img");
  expect(root.getAttribute("aria-label")).toBe("pretexa&b<c>");
  expect(doc.querySelector("title")?.textContent).toBe("pretexa&b<c>");
  expect(
    [...doc.querySelectorAll("[data-part]")].map((el) => [
      el.getAttribute("data-part"),
      el.querySelectorAll("path").length,
    ])
  ).toEqual([
    ["ground", 0],
    ["before", 3],
    ["before-joined", 3],
    ["brackets", 2],
    ["bracketed", 3],
    ["after", 3],
  ]);
  // Every shape is closed and filled, with no float dust in its numbers.
  for (const path of doc.querySelectorAll("path")) {
    expect(path.getAttribute("fill")).toMatch(HEX_FILL);
    expect(path.getAttribute("d")).toMatch(CLOSED);
    expect(path.getAttribute("d")).not.toMatch(FLOAT_DUST);
  }
});

it("takes the dot off every i when asked, not only the bracketed one", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  // "skai" ends the mark, so its i is the last shape. A dot is a contour.
  const lastContours = (dotlessAll: boolean) => {
    const svg =
      logoTypeStill(
        { ...defaultsOf(logoTypeTool.params), dotlessAll, dotlessI: false },
        { palette: ["#00ab8c"] }
      ) ?? "";
    const paths = [
      ...new DOMParser()
        .parseFromString(svg, "image/svg+xml")
        .querySelectorAll("path"),
    ];
    return {
      bracketed: paths[3]?.getAttribute("d")?.match(/M/g)?.length,
      last: paths.at(-1)?.getAttribute("d")?.match(/M/g)?.length,
    };
  };
  expect(lastContours(false)).toEqual({ bracketed: 2, last: 2 });
  expect(lastContours(true)).toEqual({ bracketed: 1, last: 1 });
});

it("cuts the dot from an i's outline, for a face with no dotless i", async () => {
  await fontReady("DM Sans", 400);
  const font = outlineFontFor("DM Sans", 400);
  if (!font) {
    throw new Error("The face did not load");
  }
  const shapes = (letter: string) =>
    withoutDot(font.getPath(letter, 0, 0, 100))
      .toPathData(2)
      .match(/M/g)?.length;
  const dotted = font.getPath("i", 0, 0, 100);
  const stemTop = withoutDot(font.getPath("i", 0, 0, 100)).getBoundingBox().y1;
  expect(shapes("i")).toBe(1);
  // What is left is the stem: lower than the dot was.
  expect(stemTop).toBeGreaterThan(dotted.getBoundingBox().y1);
  // A letter's counter is not a dot.
  expect(shapes("o")).toBe(2);
  expect(shapes("l")).toBe(1);
});

it("centres the brackets on the letters, then moves them up or down", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const host = document.createElement("div");
  document.body.append(host);
  const boxes = (bracketShift: number) => {
    host.innerHTML =
      logoTypeStill(
        { ...defaultsOf(logoTypeTool.params), bracketShift },
        { palette: ["#00ab8c"] }
      ) ?? "";
    const paths = [...host.querySelectorAll<SVGPathElement>("path")];
    const letters = paths.slice(2, 5).map((p) => p.getBBox());
    const top = Math.min(...letters.map((b) => b.y));
    const bottom = Math.max(...letters.map((b) => b.y + b.height));
    const bracket = paths[0]?.getBBox() as DOMRect;
    return {
      above: top - bracket.y,
      below: bracket.y + bracket.height - bottom,
    };
  };
  const even = boxes(0);
  expect(even.above).toBeCloseTo(even.below, 0);
  const up = boxes(10);
  expect(up.above).toBeGreaterThan(even.above);
  expect(up.below).toBeLessThan(even.below);
  host.remove();
});

it("frames the logo tight to its ink, with only the room that is set", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const ctx = { height: 300, image: null, palette: ["#00ab8c"], width: 900 };
  const frameOf = (space: number) => {
    const svg = logoTypeTool.render(
      { ...defaultsOf(logoTypeTool.params), space },
      ctx
    );
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    document.body.innerHTML = svg;
    const drawn = document.body.querySelector("svg") as SVGSVGElement;
    const ink = drawn.getBBox();
    const [x, y, w, h] = (doc.documentElement.getAttribute("viewBox") ?? "")
      .split(" ")
      .map(Number);
    return { h, ink, w, x, y };
  };
  const tight = frameOf(0);
  // Nothing around the ink: the frame is the ink's box, to a rounding.
  expect(Math.abs(tight.x - tight.ink.x)).toBeLessThan(1);
  expect(Math.abs(tight.y - tight.ink.y)).toBeLessThan(1);
  expect(Math.abs(tight.w - tight.ink.width)).toBeLessThan(1);
  expect(Math.abs(tight.h - tight.ink.height)).toBeLessThan(1);
  // More space is a wider frame round the same ink.
  expect(frameOf(20).w).toBeGreaterThan(tight.w);
  document.body.innerHTML = "";
});

it("keeps a margin round the logo when it has a background", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const ctx = { height: 300, image: null, palette: ["#00ab8c"], width: 900 };
  const widthOf = (values: Record<string, string | boolean>) => {
    const svg = logoTypeTool.render(
      { ...defaultsOf(logoTypeTool.params), ...values },
      ctx
    );
    return Number(svg.match(VIEW_WIDTH)?.[1]);
  };
  const bare = widthOf({ ground: false });
  const card = widthOf({ ground: true, groundColor: "#ffffff" });
  expect(card).toBeGreaterThan(bare);
  const svg = logoTypeTool.render(
    {
      ...defaultsOf(logoTypeTool.params),
      ground: true,
      groundColor: "#ffffff",
    },
    ctx
  );
  expect(svg).toContain('fill="#ffffff"');
});

it("sets words before the brackets, and a smaller, raised bracketed word (Pretex[t])", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const ctx = { height: 300, image: null, palette: ["#00ab8c"], width: 900 };
  const values = {
    ...defaultsOf(logoTypeTool.params),
    before: "pretex",
    beforeInk: "#111111",
    lead: "t",
    leadRaise: 40,
    leadSize: 60,
    rest: "",
  };
  const doc = new DOMParser().parseFromString(
    logoTypeTool.render(values, ctx),
    "image/svg+xml"
  );
  const paths = [...doc.querySelectorAll("path")];
  // p r e t e x, then two brackets, then the t.
  expect(paths).toHaveLength(9);
  expect(paths[0]?.getAttribute("fill")).toBe("#111111");
  expect(doc.querySelector("title")?.textContent).toBe("pretext");
  document.body.innerHTML = new XMLSerializer().serializeToString(doc);
  const drawn = [...document.body.querySelectorAll("path")];
  const before = drawn[0]?.getBBox();
  const bracket = drawn[6]?.getBBox();
  const t = drawn[8]?.getBBox();
  // The bracketed t comes after "pretex", smaller than its letters, and raised.
  expect((bracket?.x ?? 0) > (before?.x ?? 0)).toBe(true);
  expect((t?.height ?? 0) < (drawn[3]?.getBBox().height ?? 0)).toBe(true);
  expect((t?.y ?? 0) < (drawn[3]?.getBBox().y ?? 0)).toBe(true);
  document.body.innerHTML = "";
});

it("joins two parts before the brackets, each in its own color (pre, tex, [t])", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const svg = logoTypeTool.render(
    {
      ...defaultsOf(logoTypeTool.params),
      before: "pre",
      before2: "tex",
      before2Ink: "#00ab8c",
      beforeInk: "#111111",
      lead: "t",
      rest: "",
    },
    { height: 300, image: null, palette: ["#00ab8c"], width: 900 }
  );
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const fills = [...doc.querySelectorAll("path")].map((p) =>
    p.getAttribute("fill")
  );
  expect(fills.slice(0, 3)).toEqual(["#111111", "#111111", "#111111"]);
  expect(fills.slice(3, 6)).toEqual(["#00ab8c", "#00ab8c", "#00ab8c"]);
  expect(doc.querySelector("title")?.textContent).toBe("pretext");
});

it("sets each part before the brackets in its own typeface", async () => {
  await Promise.all([
    fontReady("DM Sans", 400),
    fontReady("DM Sans", 600),
    fontReady("DM Sans", 900),
  ]);
  const ctx = { height: 300, image: null, palette: ["#00ab8c"], width: 900 };
  const base = {
    ...defaultsOf(logoTypeTool.params),
    before: "pre",
    before2: "tex",
    lead: "t",
    rest: "",
  };
  const widthOfTex = (weight: string) => {
    document.body.innerHTML = logoTypeTool.render(
      { ...base, before2Weight: weight },
      ctx
    );
    const paths = [...document.body.querySelectorAll("path")];
    const first = paths[3]?.getBBox();
    const last = paths[5]?.getBBox();
    return (last?.x ?? 0) + (last?.width ?? 0) - (first?.x ?? 0);
  };
  // Black letters are wider than regular ones: the joined part has its own face.
  expect(widthOfTex("900")).toBeGreaterThan(widthOfTex("400"));
  document.body.innerHTML = "";
});

it("places a shape from another Studio tool beside the words", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const square =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><rect id="the-shape" width="1000" height="1000" fill="#ff0000"/></svg>';
  const ctx = {
    height: 300,
    image: null,
    palette: ["#00ab8c"],
    renderTool: () => square,
    width: 900,
  };
  const base = defaultsOf(logoTypeTool.params);
  const widthOf = (svg: string) => Number(svg.match(VIEWBOX_WIDTH)?.[1]);
  const bare = logoTypeTool.render(base, ctx);
  const shape = JSON.stringify({ tool: "shapes", values: {} });
  const withShape = logoTypeTool.render({ ...base, shape }, ctx);
  expect(withShape).toContain('id="the-shape"');
  // Left of the words: the frame grows to hold it.
  expect(widthOf(withShape)).toBeGreaterThan(widthOf(bare));
  // Behind the words by default, drawn first; in front, drawn last.
  expect(withShape.indexOf("the-shape")).toBeLessThan(
    withShape.indexOf("<path")
  );
  const front = logoTypeTool.render({ ...base, shape, shapeFront: true }, ctx);
  expect(front.lastIndexOf("<path")).toBeLessThan(front.indexOf("the-shape"));
});

it("sizes each slot on its own", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const ctx = { height: 300, image: null, palette: ["#00ab8c"], width: 900 };
  const heightOfRest = (restSize: number) => {
    document.body.innerHTML = logoTypeTool.render(
      { ...defaultsOf(logoTypeTool.params), restSize },
      ctx
    );
    // v i a, brackets, then s k a i: the k is the tallest of the second word.
    return (
      [...document.body.querySelectorAll("path")][6]?.getBBox().height ?? 0
    );
  };
  expect(heightOfRest(50)).toBeLessThan(heightOfRest(100) * 0.6);
  document.body.innerHTML = "";
});

it("spaces each word's letters on its own, and the next part follows", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const ctx = { height: 300, image: null, palette: ["#00ab8c"], width: 900 };
  const base = defaultsOf(logoTypeTool.params);
  // Each letter's leftmost x, in drawing order: two brackets, v i a, s k a i.
  const lefts = (values: StudioValues) => {
    const svg = logoTypeTool.render(values, ctx);
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    return [...doc.querySelectorAll("path")].map((p) => {
      const xs = (p.getAttribute("d") ?? "")
        .match(/-?\d+(?:\.\d+)?/g)
        ?.filter((_, i) => i % 2 === 0)
        .map(Number);
      return Math.min(...(xs ?? [0]));
    });
  };
  const width = (svg: string) => Number(svg.match(VIEWBOX_WIDTH)?.[1]);
  const plain = lefts(base);
  const leadSpaced = lefts({ ...base, leadTracking: 200 });
  const restSpaced = lefts({ ...base, restTracking: 200 });
  const gap = (xs: number[], a: number, b: number) =>
    (xs[b] ?? 0) - (xs[a] ?? 0);
  // "via" opens up; the second word moves right after it.
  expect(gap(leadSpaced, 2, 4)).toBeGreaterThan(gap(plain, 2, 4));
  expect(gap(leadSpaced, 4, 5)).toBeCloseTo(gap(plain, 4, 5), 0);
  // "skai" opens up; "via" stays as it was.
  expect(gap(restSpaced, 5, 8)).toBeGreaterThan(gap(plain, 5, 8));
  expect(gap(restSpaced, 2, 4)).toBeCloseTo(gap(plain, 2, 4), 5);
  // And the logo is wider for it.
  expect(
    width(logoTypeTool.render({ ...base, restTracking: 200 }, ctx))
  ).toBeGreaterThan(width(logoTypeTool.render(base, ctx)));
});
