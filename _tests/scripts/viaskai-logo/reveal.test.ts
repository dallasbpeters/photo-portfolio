import { describe, expect, it } from "vitest";
import { pathBox } from "../../../scripts/viaskai-logo/geometry.mjs";
import {
  buildReveal,
  logoParts,
} from "../../../scripts/viaskai-logo/reveal.mjs";

/**
 * The animated viaskai logo is built from whatever logo the kit holds, so
 * its sizes come from the logo's own paths.
 */

const box = (x: number, w: number, fill: string) =>
  `<path d="M${x},40h${w}v80h-${w}z" fill="${fill}"/>`;

const INK = "#020402";
const MINT = "#00ab8c";
/** Each keyframe's name and body; and a name's per-logo mark. */
const KEYFRAMES = /@keyframes vsk\w*-[\w-]+ \{[^}]*/g;
const MARKED = /vsk\w*-/;

const logo = (letters = 7) =>
  `<svg viewBox="0 0 568 151">${[
    `<path d="M4,2h56v147h-56z" fill="${MINT}"/>`,
    `<path d="M202,2h56v147h-56z" fill="${MINT}"/>`,
    ...[32, 118, 144, 276, 340, 438, 522]
      .slice(0, letters)
      .map((x) => box(x, 40, INK)),
  ].join("")}</svg>`;

const sprites = {
  "cloud-sprite": "data:,",
  "cloud-sprite-2": "data:,",
  "cloud-sprite-8": "data:,",
};

describe("pathBox", () => {
  it("measures lines and relative moves", () => {
    expect(pathBox("M10,20h30v5h-30z")).toEqual({
      maxX: 40,
      maxY: 25,
      minX: 10,
      minY: 20,
    });
  });

  it("includes a curve's bulge", () => {
    expect(pathBox("M0,0c0,10 10,10 10,0").maxY).toBeCloseTo(7.5, 1);
  });
});

describe("logoParts", () => {
  it("splits brackets from letters by color, letters left to right", () => {
    const parts = logoParts(logo());
    expect(parts.ink).toBe(INK);
    expect(parts.mint).toBe(MINT);
    expect(parts.via.map((l) => l.box.minX)).toEqual([32, 118, 144]);
    expect(parts.skai.map((l) => l.box.minX)).toEqual([276, 340, 438, 522]);
  });

  it("refuses a logo with the wrong number of letters", () => {
    expect(() => logoParts(logo(6))).toThrow("7 letter paths");
  });
});

describe("buildReveal", () => {
  it("takes its size and colors from the logo", () => {
    const svg = buildReveal(logo(), sprites);
    expect(svg).toContain('viewBox="0 0 568 151"');
    expect(svg).toContain(`stroke: ${INK}`);
    expect(svg).toContain(`fill: ${MINT}`);
    // The caret starts left of the "v" (12 units at a 115-tall skai, scaled
    // to this one's 80) and ends past the "a".
    expect(svg).toContain('-caret" x="23.7"');
    expect(svg).toContain("translateX(163.1px)");
  });
});

it("draws a white version for dark grounds, with the sky and clouds kept", () => {
  const white = buildReveal(logo(), sprites, { tone: "white" });
  const colored = buildReveal(logo(), sprites);
  const colors = (svg: string) =>
    new Set(
      [...svg.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0].toLowerCase())
    );
  // Only the letters change: the mint and the sky's blues stay.
  const kept = [...colors(colored)].filter((c) => colors(white).has(c));
  expect(kept).toContain("#1c3fb8");
  expect(kept).toContain("#2a7fd0");
  expect(kept).toContain(MINT.toLowerCase());
  expect(colors(white).size).toBe(kept.length + 1);
  expect(colors(white)).toContain("#ffffff");
  expect(white).toContain('-cloud"');
  expect(white.match(/<image/g)?.length).toBe(colored.match(/<image/g)?.length);
  // The motion is the same as the colored one's.
  const keyframes = (svg: string) =>
    svg.match(KEYFRAMES)?.map((k) => k.replace(MARKED, "vsk-"));
  expect(keyframes(white)).toEqual(keyframes(colored));
});

describe("the clouds' size", () => {
  it("follows the logo's own skai, so a logo at any size gets the same clouds", () => {
    // Each cloud's width over the sprite's own 360.
    const scales = (svg: string) =>
      [...svg.matchAll(/class="vsk\w*-cloud"[^>]*width="([\d.]+)"/g)].map(
        (m) => Number(m[1]) / 360
      );
    // The test logo's skai is 80 tall: the clouds are 80/115 of their size,
    // drawn at 0.6 of that for thin letters.
    const small = scales(buildReveal(logo(), sprites));
    expect(small[0]).toBeCloseTo(((0.45 * 80) / 115) * 0.6, 2);
    // Twice as tall a logo, twice as big clouds.
    const tall = logo().replaceAll("v80h", "v160h");
    const big = scales(buildReveal(tall, sprites));
    expect(big[0] / (small[0] ?? 1)).toBeCloseTo(2, 1);
  });
});
