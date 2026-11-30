import paper from "paper";
import { afterEach, describe, expect, it } from "vitest";
import {
  effectsOf,
  setEffects,
} from "../../../../src/boards/svgEditor/effects";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";

/** Blur and the other effects: saved as SVG filters, drawn live, clippable. */

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <rect x="50" y="50" width="100" height="100" fill="#ff0000"/>
</svg>`;

let canvas: HTMLCanvasElement | null = null;
let engine: SvgEditorEngine | null = null;

const open = (svg: string) => {
  canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 200;
  const stage = document.createElement("div");
  stage.append(canvas);
  document.body.append(stage);
  engine = new SvgEditorEngine(canvas, svg);
  return engine;
};

afterEach(() => {
  engine?.destroy();
  canvas?.parentElement?.remove();
  engine = null;
  canvas = null;
});

const shapes = (e: SvgEditorEngine) =>
  e.scope.project.getItems({ class: paper.Path }) as paper.Path[];

describe("effects", () => {
  it("saves a blur as an SVG filter, and reopens with it", () => {
    const e = open(SVG);
    const [rect] = shapes(e);
    e.select(rect as paper.Item);
    setEffects(e, { blur: 8 });
    const saved = e.toSvg();
    expect(saved).toContain('stdDeviation="8"');
    expect(saved).toContain(`filter="url(#fx-1)"`);
    e.undo();
    expect(e.toSvg()).not.toContain("feGaussianBlur");

    const again = open(saved);
    expect(effectsOf(shapes(again)[0])?.blur).toBe(8);
  });

  it("writes dither as noise and stepped tones", () => {
    const e = open(SVG);
    e.select(shapes(e)[0] as paper.Item);
    setEffects(e, { dither: 2, grain: 0.3 });
    const saved = e.toSvg();
    expect(saved).toContain("feTurbulence");
    // Attributes are saved A to Z (svgTidy.ts).
    expect(saved).toContain('tableValues="0 1" type="discrete"');
  });

  it("draws the blur live on the canvas", () => {
    const e = open(SVG);
    const alphaAt = (x: number, y: number) => {
      e.scope.view.update();
      const ctx = canvas?.getContext("2d");
      const point = e.scope.view.projectToView(new paper.Point(x, y));
      const ratio = e.scope.view.pixelRatio;
      return (
        ctx?.getImageData(
          Math.round(point.x * ratio),
          Math.round(point.y * ratio),
          1,
          1
        ).data[3] ?? 0
      );
    };
    // Just outside the square's edge: empty when sharp, soft when blurred.
    expect(alphaAt(46, 100)).toBe(0);
    e.select(shapes(e)[0] as paper.Item);
    setEffects(e, { blur: 6 });
    e.clearSelection();
    expect(alphaAt(46, 100)).toBeGreaterThan(0);
  });

  it("keeps a blurred shape's filter when it is clipped", async () => {
    const e =
      open(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <rect x="20" y="20" width="160" height="160" fill="#ff0000"/>
  <circle cx="100" cy="100" r="50" fill="#000"/>
</svg>`);
    const [rect, circle] = shapes(e);
    e.select(rect as paper.Item);
    setEffects(e, { blur: 10 });
    e.select(rect as paper.Item);
    e.select(circle as paper.Item, true);
    const problem = await e.clip();
    expect(problem).toBeFalsy();
    const saved = e.toSvg();
    expect(saved).toContain("clip-path");
    expect(saved).toContain('stdDeviation="10"');
  });
});
