import { expect, it } from "vitest";
import {
  placeShape,
  svgPart,
} from "../../../../../src/boards/studio/generators/logoShape";

const WORDS = { bottom: 100, left: 0, right: 400, top: 0 };

it("keeps an SVG's drawing and its own viewBox", () => {
  const part = svgPart(
    '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24z"/></svg>'
  );
  expect(part).toEqual({
    inner: '<path d="M0 0h24v24z"/>',
    viewBox: "0 0 24 24",
  });
});

it("uses width and height when an SVG has no viewBox", () => {
  expect(svgPart('<svg width="40" height="20"><rect/></svg>')?.viewBox).toBe(
    "0 0 40 20"
  );
});

it("takes out scripts and event handlers", () => {
  const part = svgPart(
    '<svg viewBox="0 0 1 1"><script>alert(1)</script><rect onclick="x()" width="1"/></svg>'
  );
  expect(part?.inner).toBe('<rect width="1"/>');
});

it("places a board SVG as the logo's shape, with no tool to draw it", () => {
  const placed = placeShape(
    {
      shapePlace: "left",
      shapeSize: 100,
      shapeSvg: '<svg viewBox="0 0 10 10"><circle r="5"/></svg>',
    },
    WORDS,
    100,
    undefined
  );
  expect(placed?.svg).toContain('<circle r="5"/>');
  expect(placed?.box.right).toBeLessThanOrEqual(WORDS.left);
});

it("draws nothing when neither an SVG nor a tool is picked", () => {
  expect(placeShape({}, WORDS, 100, undefined)).toBeNull();
});

const NUMBER = /-?[\d.]+/g;
const attr = (svg: string, name: string) =>
  (svg.match(new RegExp(`<svg[^>]* ${name}="([^"]+)"`))?.[1] ?? "")
    .match(NUMBER)
    ?.map(Number) ?? [];

it("fits the shape to what it draws, leaving empty canvas out", () => {
  // A wide bar in the middle of a big empty square, on a full background.
  const placed = placeShape(
    {
      shapeSize: 100,
      shapeSvg:
        '<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#fff"/><rect x="10" y="40" width="80" height="20"/></svg>',
    },
    WORDS,
    100,
    undefined
  );
  const svg = placed?.svg ?? "";
  const [vx = 0, vy = 0, vw = 0, vh = 0] = attr(svg, "viewBox");
  // The bar, with a hair of room for a stroke.
  const near = (got: number, want: number) =>
    expect(Math.abs(got - want)).toBeLessThan(2);
  near(vx, 10);
  near(vy, 40);
  near(vw, 80);
  near(vh, 20);
  // 100 across, about a quarter of that high: the bar's own proportions.
  near(attr(svg, "width")[0] ?? 0, 100);
  near(attr(svg, "height")[0] ?? 0, 25);
});

it("takes a width and a height of its own, stretching the drawing", () => {
  const placed = placeShape(
    {
      shapeFit: "set",
      shapeHeight: 50,
      shapeSvg: '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="5"/></svg>',
      shapeWidth: 200,
    },
    WORDS,
    100,
    undefined
  );
  const svg = placed?.svg ?? "";
  expect(attr(svg, "width")[0]).toBe(200);
  expect(attr(svg, "height")[0]).toBe(50);
  expect(svg).toContain('preserveAspectRatio="none"');
  expect((placed?.box.right ?? 0) - (placed?.box.left ?? 0)).toBeCloseTo(200);
});
