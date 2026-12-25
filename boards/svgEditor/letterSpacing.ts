import paper from "paper";
import type { SvgEditorEngine } from "./engine";

/**
 * Letter spacing on text in the SVG editor.
 *
 * Paper.js has none, but it draws text with the canvas, and the canvas has
 * `letterSpacing`. So the spacing lives on the text as `data.letterSpacing`
 * (in the drawing's own units), is set on the canvas while that text is
 * drawn and measured, and goes into the file as the SVG `letter-spacing`
 * attribute, which is read back when the file opens.
 */

type Ctx = CanvasRenderingContext2D & { letterSpacing?: string };

/** The text's spacing, in drawing units; 0 for none. */
export const spacingOf = (text: paper.PointText): number => {
  const value = Number(text.data?.letterSpacing);
  return Number.isFinite(value) ? value : 0;
};

let installed = false;

/** Teaches paper.js's text to draw and measure with its spacing. Once. */
export const installLetterSpacing = () => {
  if (installed) {
    return;
  }
  installed = true;
  const proto = paper.PointText.prototype as unknown as {
    _draw: (ctx: Ctx, ...rest: unknown[]) => void;
    _getBounds: (...args: unknown[]) => paper.Rectangle;
  };
  const draw = proto._draw;
  proto._draw = function (this: paper.PointText, ctx: Ctx, ...rest) {
    const spacing = spacingOf(this);
    if (!spacing || ctx.letterSpacing === undefined) {
      draw.call(this, ctx, ...rest);
      return;
    }
    const before = ctx.letterSpacing;
    ctx.letterSpacing = `${spacing}px`;
    draw.call(this, ctx, ...rest);
    ctx.letterSpacing = before;
  };
  const bounds = proto._getBounds;
  proto._getBounds = function (this: paper.PointText, ...args) {
    const box = bounds.apply(this, args);
    const spacing = spacingOf(this);
    const longest = Math.max(
      0,
      ...String(this.content ?? "")
        .split("\n")
        .map((line) => line.length)
    );
    if (!spacing || longest === 0) {
      return box;
    }
    // The canvas adds the spacing after every letter, the last included.
    const [matrix] = args as [paper.Matrix | null | undefined];
    const extra = spacing * longest * (matrix ? matrix.scaling.x : 1);
    return new paper.Rectangle(box.x, box.y, box.width + extra, box.height);
  };
};

/** Sets the spacing on the selected text, as one undoable step. */
export const setLetterSpacing = (engine: SvgEditorEngine, value: number) => {
  const { text } = engine;
  if (!text) {
    return;
  }
  engine.checkpoint();
  text.data.letterSpacing = value;
  // The cached bounds were measured without it.
  text.content = `${text.content}`;
  engine.notify();
};

/**
 * The spacing each <text> of a file states, in order, in drawing units: a
 * plain number or px, or em of the text's own size.
 */
const spacingsIn = (svg: string): number[] => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  return Array.from(doc.querySelectorAll("text")).map((text) => {
    const raw =
      text.getAttribute("letter-spacing") ??
      (text as SVGElement).style?.letterSpacing ??
      "";
    const n = Number.parseFloat(raw);
    if (!Number.isFinite(n)) {
      return 0;
    }
    if (raw.trim().endsWith("em")) {
      return (
        n * (Number.parseFloat(text.getAttribute("font-size") ?? "") || 16)
      );
    }
    return n;
  });
};

/** Each opened text takes the spacing its file gave it. */
export const adoptLetterSpacing = (texts: paper.PointText[], svg: string) => {
  const spacings = spacingsIn(svg);
  texts.forEach((text, i) => {
    const spacing = spacings[i] ?? 0;
    if (spacing) {
      text.data.letterSpacing = spacing;
    }
  });
};

/** Each exported <text>, in order, with its spacing written out. */
export const tagLetterSpacing = (
  element: Element,
  texts: paper.PointText[]
) => {
  Array.from(element.querySelectorAll("text")).forEach((node, i) => {
    const text = texts[i];
    const spacing = text ? spacingOf(text) : 0;
    if (spacing) {
      node.setAttribute("letter-spacing", String(spacing));
    }
  });
};
