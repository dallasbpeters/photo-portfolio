import { afterEach, describe, expect, it } from "vitest";
import { parseFontRef } from "../../../../config/fontRef.js";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import {
  asFontRef,
  outlineSourceFor,
} from "../../../../src/boards/svgEditor/outlineText";
import { rememberUpload } from "../../../../src/theme/uploadedFamilies";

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
  engine = null;
  canvas = null;
});

describe("outlineSourceFor", () => {
  it("finds a bundled, a Fontshare and a Google face, and no system face", () => {
    expect(outlineSourceFor("Archivo")).toBe("Archivo");
    expect(outlineSourceFor("Sentient")).toBe("f:sentient:Sentient");
    expect(outlineSourceFor("'Spectral', serif")).toBe("g:Spectral");
    expect(outlineSourceFor("Georgia, serif")).toBeNull();
  });

  it("names an app face by its ref, in any case", () => {
    // Google knows "Geist", not "geist": the bare id was refused.
    expect(outlineSourceFor("geist")).toBe("p:geist");
    expect(outlineSourceFor('"Geist Variable", sans-serif')).toBe("p:geist");
  });
});

describe("asFontRef", () => {
  it("turns the picker's app font id into its ref, and leaves refs alone", () => {
    expect(asFontRef("geist")).toBe("p:geist");
    expect(asFontRef("g:Geist")).toBe("g:Geist");
    expect(asFontRef("Archivo")).toBe("Archivo");
  });
});

describe("Picking a font", () => {
  it("keeps an app face as its ref, so it can be outlined", () => {
    const e = open(svgWith("Archivo"));
    e.selectAll();
    e.setTextFont("geist");
    expect(e.text?.data.fontRef).toBe("p:geist");
    expect(e.text?.fontFamily).toBe("Geist Variable");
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

it("outlines a kit's uploaded family from its own file, not Google", () => {
  const ref = "u:abc123/brand-fonts/rift-soft.css:Rift Soft";
  rememberUpload(ref, parseFontRef(ref));
  expect(outlineSourceFor('"Rift Soft", sans-serif')).toBe(ref);
});
