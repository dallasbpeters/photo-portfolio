import paper from "paper";
import { afterEach, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import {
  setLetterSpacing,
  spacingOf,
} from "../../../../src/boards/svgEditor/letterSpacing";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200"><text x="20" y="100" font-size="40" letter-spacing="0.25em">WIDE</text></svg>`;

let engine: SvgEditorEngine | null = null;

const open = (svg: string) => {
  const canvas = document.createElement("canvas");
  canvas.width = 400;
  canvas.height = 200;
  document.body.append(canvas);
  engine = new SvgEditorEngine(canvas, svg);
  return engine;
};

afterEach(() => {
  engine?.destroy();
  engine = null;
});

const firstText = (e: SvgEditorEngine) =>
  e.scope.project.getItems({ class: paper.PointText })[0] as paper.PointText;

it("reads a file's letter spacing, in em of the text's size", () => {
  const e = open(SVG);
  expect(spacingOf(firstText(e))).toBe(10);
});

it("widens the text by its spacing, and saves it into the file", () => {
  const e = open(SVG);
  const text = firstText(e);
  e.select(text);
  setLetterSpacing(e, 0);
  const tight = text.bounds.width;
  setLetterSpacing(e, 20);
  // Four letters, 20 after each.
  expect(Math.round(text.bounds.width - tight)).toBe(80);
  const saved = e.toSvg();
  const doc = new DOMParser().parseFromString(saved, "image/svg+xml");
  expect(doc.querySelector("text")?.getAttribute("letter-spacing")).toBe("20");
  // Undo puts the spacing back as it was.
  e.undo();
  expect(spacingOf(firstText(e))).toBe(0);
});
