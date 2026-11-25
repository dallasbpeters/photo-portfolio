import paper from "paper";
import type { SvgEditorEngine } from "./engine";

/**
 * Effects on a shape or group in the SVG editor: blur, grain, dither and
 * posterize, as real SVG filters, so the saved file carries them and any
 * browser draws them. They sit on the item (`data.fx`, which paper.js keeps
 * through transforms, undo and the file), so a blurred shape can be clipped
 * like any other: put it under a shape and press Clip.
 *
 * On the editor's canvas the same filter is drawn live, through the canvas
 * filter (ctx.filter) pointing at a copy of it in the page, scaled to the
 * zoom so a blur looks the same size at every zoom.
 */

export interface Effects {
  /** Blur radius, in the file's units. 0 is off. */
  blur?: number;
  /** Dither: the tones each colour is cut to, with noise to spread them. 0 is off. */
  dither?: number;
  /** Grain: film noise, 0–1. */
  grain?: number;
  /** Posterize: the tones each colour is cut to, cleanly. 0 is off. */
  posterize?: number;
}

const MAX_BLUR = 200;
const MAX_LEVELS = 16;

const clamp = (v: unknown, min: number, max: number): number =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v))
    : 0;

/** An item's effects, cleaned; null when it has none switched on. */
export const effectsOf = (
  item: paper.Item | null | undefined
): Effects | null => {
  const raw = (item as { _data?: { fx?: unknown } } | null)?._data?.fx;
  if (typeof raw !== "object" || raw === null) {
    return null;
  }
  const o = raw as Record<string, unknown>;
  const fx: Effects = {
    blur: clamp(o.blur, 0, MAX_BLUR),
    dither: Math.round(clamp(o.dither, 0, MAX_LEVELS)),
    grain: clamp(o.grain, 0, 1),
    posterize: Math.round(clamp(o.posterize, 0, MAX_LEVELS)),
  };
  const on =
    (fx.blur ?? 0) > 0 ||
    (fx.grain ?? 0) > 0 ||
    (fx.dither ?? 0) > 1 ||
    (fx.posterize ?? 0) > 1;
  return on ? fx : null;
};

const num = (n: number) => Number(n.toFixed(4));

/** Every colour cut to `levels` tones. */
const steps = (levels: number) =>
  Array.from({ length: levels }, (_, i) => num(i / (levels - 1))).join(" ");

const quantize = (input: string, levels: number, result: string) => {
  const table = steps(levels);
  return `<feComponentTransfer in="${input}" result="${result}"><feFuncR type="discrete" tableValues="${table}"/><feFuncG type="discrete" tableValues="${table}"/><feFuncB type="discrete" tableValues="${table}"/></feComponentTransfer>`;
};

/** Grey noise added to `input`, as much as `amount`, kept to its shape. */
const noisy = (
  input: string,
  amount: number,
  frequency: number,
  seed: number,
  result: string
) =>
  `<feTurbulence type="fractalNoise" baseFrequency="${num(frequency)}" numOctaves="2" seed="${seed}" result="${result}n"/>` +
  `<feColorMatrix in="${result}n" type="saturate" values="0" result="${result}g"/>` +
  `<feComposite in="${input}" in2="${result}g" operator="arithmetic" k1="0" k2="1" k3="${num(amount)}" k4="${num(-amount / 2)}" result="${result}m"/>` +
  `<feComposite in="${result}m" in2="${input}" operator="in" result="${result}"/>`;

/**
 * The filter's steps, in order: blur, then grain, then dither, then
 * posterize. `scale` turns the file's units into the canvas's pixels for the
 * live preview; it is 1 in the saved file.
 */
export const filterSteps = (fx: Effects, scale = 1): string => {
  let input = "SourceGraphic";
  let out = "";
  if ((fx.blur ?? 0) > 0) {
    out += `<feGaussianBlur in="${input}" stdDeviation="${num((fx.blur ?? 0) * scale)}" result="fxBlur"/>`;
    input = "fxBlur";
  }
  if ((fx.grain ?? 0) > 0) {
    out += noisy(input, fx.grain ?? 0, 0.9 / scale, 3, "fxGrain");
    input = "fxGrain";
  }
  if ((fx.dither ?? 0) > 1) {
    const levels = fx.dither ?? 2;
    // Noise of about one step's height, then the steps: the tones between
    // two levels break into a scatter of both, as a dither does.
    out += noisy(input, 1 / (levels - 1), 1.2 / scale, 7, "fxNoise");
    out += quantize("fxNoise", levels, "fxDither");
    input = "fxDither";
  }
  if ((fx.posterize ?? 0) > 1) {
    out += quantize(input, fx.posterize ?? 2, "fxPoster");
    input = "fxPoster";
  }
  return out;
};

/** A whole <filter>, room left round the shape for the blur to spread into. */
export const filterElement = (id: string, fx: Effects, scale = 1): string =>
  `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">${filterSteps(fx, scale)}</filter>`;

// ---- The saved file --------------------------------------------------------

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * Writes each item's effects into the exported SVG: a <filter> in <defs> and
 * a `filter` on the element. paper.js writes an item's data as
 * `data-paper-data`, which is how the elements are found.
 */
export const writeFilters = (root: SVGSVGElement) => {
  let n = 0;
  let defs = root.querySelector(":scope > defs");
  for (const element of [...root.querySelectorAll("[data-paper-data]")]) {
    let data: unknown;
    try {
      data = JSON.parse(element.getAttribute("data-paper-data") ?? "");
    } catch {
      continue;
    }
    const fx = effectsOf({ _data: data } as unknown as paper.Item);
    if (!fx) {
      continue;
    }
    if (!defs) {
      defs = document.createElementNS(SVG_NS, "defs");
      root.prepend(defs);
    }
    n += 1;
    const id = `fx-${n}`;
    const holder = document.createElementNS(SVG_NS, "svg");
    holder.innerHTML = filterElement(id, fx);
    const filter = holder.firstElementChild;
    if (filter) {
      defs.append(filter);
      element.setAttribute("filter", `url(#${id})`);
    }
  }
};

// ---- The live preview ------------------------------------------------------

const PREVIEW_ID = "svg-editor-fx";
const previewIds = new Map<string, string>();

/** The page's hidden <svg> the canvas filters point at, made once. */
const previewDefs = (): SVGDefsElement => {
  const existing = document.getElementById(PREVIEW_ID);
  if (existing) {
    return existing.querySelector("defs") as SVGDefsElement;
  }
  const host = document.createElementNS(SVG_NS, "svg");
  host.id = PREVIEW_ID;
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("width", "0");
  host.setAttribute("height", "0");
  host.style.position = "absolute";
  host.style.pointerEvents = "none";
  const defs = document.createElementNS(SVG_NS, "defs");
  host.append(defs);
  document.body.append(host);
  return defs;
};

/** The canvas filter for these effects at this scale, made the first time. */
const previewFilter = (fx: Effects, scale: number): string => {
  const key = JSON.stringify([fx, num(scale)]);
  let id = previewIds.get(key);
  if (!id) {
    id = `svg-editor-fx-${previewIds.size + 1}`;
    const holder = document.createElementNS(SVG_NS, "svg");
    holder.innerHTML = filterElement(id, fx, scale);
    const filter = holder.firstElementChild;
    if (filter) {
      previewDefs().append(filter);
    }
    previewIds.set(key, id);
  }
  return `url(#${id})`;
};

type Draw = (
  this: paper.Item,
  ctx: CanvasRenderingContext2D,
  param: { clip?: boolean; pixelRatio?: number },
  parentStrokeMatrix?: unknown
) => void;

let installed = false;

/**
 * Teaches paper.js to draw an item's effects: the canvas filter is set while
 * the item draws and put back after. Never while drawing a clip's outline,
 * which is a path to cut by, not a picture.
 */
export const installEffectsPreview = () => {
  if (installed) {
    return;
  }
  installed = true;
  const proto = paper.Item.prototype as unknown as { draw: Draw };
  const original = proto.draw;
  proto.draw = function draw(ctx, param, parentStrokeMatrix) {
    const fx = param?.clip ? null : effectsOf(this);
    if (!fx) {
      original.call(this, ctx, param, parentStrokeMatrix);
      return;
    }
    const zoom = this.view?.zoom ?? 1;
    const own = this.globalMatrix?.scaling?.x ?? 1;
    const scale = Math.abs(zoom * own) * (param.pixelRatio ?? 1);
    ctx.save();
    ctx.filter = previewFilter(fx, scale);
    original.call(this, ctx, param, parentStrokeMatrix);
    ctx.restore();
  };
};

// ---- Changing them ----------------------------------------------------------

/** The effects the panel shows: the first selected item's. */
export const selectionEffects = (engine: SvgEditorEngine): Effects => {
  const [first] = engine.selectedTop;
  const raw = (first as { _data?: { fx?: Effects } } | undefined)?._data?.fx;
  return { blur: 0, dither: 0, grain: 0, posterize: 0, ...raw };
};

/** Sets effects on every selected item, as one undo step. */
export const setEffects = (engine: SvgEditorEngine, patch: Effects) => {
  const items = engine.selectedTop;
  if (items.length === 0) {
    return;
  }
  engine.checkpoint();
  for (const item of items) {
    item.data.fx = { ...(item.data.fx ?? {}), ...patch };
    if (!effectsOf(item)) {
      item.data.fx = undefined;
    }
  }
  engine.scope.view.update();
  engine.notify();
};
