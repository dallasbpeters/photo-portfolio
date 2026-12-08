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
  expect(placed?.svg).toContain('viewBox="0 0 10 10"');
  expect(placed?.svg).toContain('<circle r="5"/>');
  expect(placed?.box.right).toBeLessThanOrEqual(WORDS.left);
});

it("draws nothing when neither an SVG nor a tool is picked", () => {
  expect(placeShape({}, WORDS, 100, undefined)).toBeNull();
});
