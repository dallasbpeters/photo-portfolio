import { afterEach, describe, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import { outlineSourceFor } from "../../../../src/boards/svgEditor/outlineText";

/** Text turned into shapes, in a real canvas with the bundled faces. */

const svgWith = (family: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100">
  <text x="20" y="70" font-family="${family}" font-size="48" fill="#ff0000">Hi</text>
</svg>`;

let canvas: HTMLCanvasElement | null = null;
let engine: SvgEditorEngine | null = null;

const open = (svg: string) => {
  canvas = document.createElement("canvas");
  canvas.width = 400;
  canvas.height = 200;
  document.body.append(canvas);
  engine = new SvgEditorEngine(canvas, svg);
  return engine;
};

afterEach(() => {
  engine?.destroy();
  canvas?.remove();
});

describe("outlineSourceFor", () => {
  it("finds a bundled, a Fontshare and a Google face, and no system face", () => {
    expect(outlineSourceFor("Archivo")).toBe("Archivo");
    expect(outlineSourceFor("Sentient")).toBe("f:sentient:Sentient");
    expect(outlineSourceFor("'Plus Jakarta Sans', sans-serif")).toBe(
      "g:Plus Jakarta Sans"
    );
    expect(outlineSourceFor("Georgia, serif")).toBeNull();
  });
});

describe("Convert to outlines", () => {
  it("turns text into shapes where the text was, in its color", async () => {
    const e = open(svgWith("Archivo"));
    e.selectAll();
    expect(e.hasText).toBe(true);
    const { converted, missing } = await e.outlineText();
    expect(missing).toEqual([]);
    expect(converted).toBe(1);
    const out = new DOMParser().parseFromString(e.toSvg(), "image/svg+xml");
    expect(out.querySelector("text")).toBeNull();
    const path = out.querySelector("path");
    // paper.js writes a shared fill on the group around the shape.
    expect(path?.closest("[fill]")?.getAttribute("fill")).toBe("#ff0000");
    const [shape] = e.selectedTop;
    // A group named after the words, one shape per letter.
    expect(shape.name).toBe("Hi");
    expect(shape.children).toHaveLength(2);
    // Starts at the text's x, sits on its baseline.
    expect(shape.bounds.left).toBeGreaterThan(18);
    expect(shape.bounds.left).toBeLessThan(30);
    expect(shape.bounds.bottom).toBeGreaterThan(60);
    expect(shape.bounds.bottom).toBeLessThan(75);
  });

  it("reports a face it can't read and leaves that text alone", async () => {
    const e = open(svgWith("Georgia"));
    e.selectAll();
    const { converted, missing } = await e.outlineText();
    expect(converted).toBe(0);
    expect(missing).toEqual(["Georgia"]);
    expect(e.toSvg()).toContain("<text");
  });
});
