import paper from "paper";
import { afterEach, describe, expect, it } from "vitest";
import { SvgEditorEngine } from "../../../../src/boards/svgEditor/engine";
import {
  selectedTexts,
  setTransform,
  transformOf,
  transformSelectedText,
} from "../../../../src/boards/svgEditor/textTransform";

const LABELS = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200">
  <text x="40" y="80" font-family="sans-serif" font-size="24">patient data</text>
  <text x="40" y="160" font-family="sans-serif" font-size="24">genomics</text>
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

const textsOf = (e: SvgEditorEngine) =>
  e.scope.project.getItems({ class: paper.PointText }) as paper.PointText[];

afterEach(() => {
  engine?.destroy();
  canvas?.remove();
  engine = null;
  canvas = null;
});

describe("text angle", () => {
  it("turns and slants a text to exact angles, its centre kept", () => {
    const e = open(LABELS);
    const [label] = textsOf(e);
    if (!label) {
      throw new Error("no text");
    }
    const centre = label.position.clone();
    setTransform(label, { rotation: -15, skew: 20 });
    expect(transformOf(label)).toEqual({ rotation: -15, skew: 20 });
    expect(label.position.getDistance(centre)).toBeLessThan(0.01);
    // Setting one keeps the other.
    setTransform(label, { rotation: 10 });
    expect(transformOf(label)).toEqual({ rotation: 10, skew: 20 });
  });

  it("sets every selected text to the same angle, as one undo step", () => {
    const e = open(LABELS);
    const [a, b] = textsOf(e);
    if (!(a && b)) {
      throw new Error("no text");
    }
    e.select(a);
    e.select(b, true);
    expect(selectedTexts(e)).toHaveLength(2);
    transformSelectedText(e, { rotation: -12, skew: -18 });
    expect(transformOf(a)).toEqual({ rotation: -12, skew: -18 });
    expect(transformOf(b)).toEqual({ rotation: -12, skew: -18 });
    e.undo();
    const [back] = textsOf(e);
    expect(back && transformOf(back)).toEqual({ rotation: 0, skew: 0 });
  });

  it("writes the angle into the SVG as live text that opens again the same", () => {
    const e = open(LABELS);
    const [label] = textsOf(e);
    if (!label) {
      throw new Error("no text");
    }
    e.select(label);
    transformSelectedText(e, { rotation: -15, skew: 20 });
    const svg = e.toSvg();
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    const node = [...doc.querySelectorAll("text")].find((t) =>
      t.textContent?.includes("patient data")
    );
    expect(node).toBeTruthy();
    expect(
      node?.closest("[transform]") ?? node?.getAttribute("transform")
    ).toBeTruthy();
    engine?.destroy();
    canvas?.remove();
    const again = open(svg);
    const reopened = textsOf(again).find((t) =>
      t.content.includes("patient data")
    );
    expect(reopened && transformOf(reopened)).toEqual({
      rotation: -15,
      skew: 20,
    });
  });
});
