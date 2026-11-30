import { afterEach, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import {
  dashOf,
  fillOf,
  setDash,
  setFill,
} from "../../../../src/boards/svgEditor/fillStyle";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect x="20" y="20" width="160" height="160" fill="#2853dd" stroke="#041045" stroke-width="4"/></svg>`;

let engine: SvgEditorEngine | null = null;
afterEach(() => {
  engine?.destroy();
  engine = null;
});

const open = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  document.body.append(canvas);
  engine = new SvgEditorEngine(canvas, SVG);
  engine.selectAll();
  return engine;
};

it("fills with a linear or radial gradient, and saves it", () => {
  const e = open();
  setFill(e, { from: "#ff0000", kind: "linear", to: "#0000ff" });
  expect(fillOf(e)).toEqual({ from: "#ff0000", kind: "linear", to: "#0000ff" });
  // The panel's paint still reads with a gradient fill.
  expect(() => e.paint).not.toThrow();
  let doc = new DOMParser().parseFromString(e.toSvg(), "image/svg+xml");
  expect(doc.querySelector("linearGradient")).not.toBeNull();
  setFill(e, { from: "#ff0000", kind: "radial", to: "#0000ff" });
  doc = new DOMParser().parseFromString(e.toSvg(), "image/svg+xml");
  expect(doc.querySelector("radialGradient")).not.toBeNull();
  setFill(e, { from: "#00ff00", kind: "solid", to: "#00ff00" });
  expect(fillOf(e)?.kind).toBe("solid");
});

it("dashes the stroke, and saves the dashes", () => {
  const e = open();
  setDash(e, 6);
  expect(dashOf(e)).toBe(6);
  const doc = new DOMParser().parseFromString(e.toSvg(), "image/svg+xml");
  expect(
    doc.querySelector("[stroke-dasharray]")?.getAttribute("stroke-dasharray")
  ).toBe("6,6");
  setDash(e, 0);
  expect(dashOf(e)).toBe(0);
});
