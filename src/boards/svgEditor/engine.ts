import paper from "paper";
import { parseFontRef } from "../../../config/fontRef.js";
import { loadFontRefReady } from "../../theme/remoteFonts";
import { installEffectsPreview, writeFilters } from "./effects";
import { adoptLetterSpacing, installLetterSpacing } from "./letterSpacing";
import { asFontRef, outlineSourceFor, textToPath } from "./outlineText";
import { tagTextFonts, textFontRefs } from "./svgFonts";
import { imagesToLinks } from "./svgImages";
import {
  groupsToMasks,
  MASK_BODY_PREFIX,
  MASK_PREFIX,
  MASK_SOURCE_PREFIX,
  masksToGroups,
} from "./svgMasks";
import { tidySvg, titleOf } from "./svgTidy";

/**
 * The SVG editor's document: one SVG held in a paper.js scope, with the
 * commands the tool bar runs on it. The tools (tools.ts) move points; this
 * owns what the document is, what is selected, and the history.
 *
 * Everything the editor changes is a change to paper's scene graph, and the
 * file is written from that graph on save, so what is saved is exactly what
 * was on screen — no second model to keep in step.
 */

export type AlignEdge =
  | "left"
  | "center"
  | "right"
  | "top"
  | "middle"
  | "bottom";

export type BooleanOp =
  | "unite"
  | "subtract"
  | "intersect"
  | "exclude"
  | "divide";

export interface Paint {
  fill: string | null;
  opacity: number;
  stroke: string | null;
  strokeWidth: number;
}

/** A mask's shapes are shown this faded while editing, so the body reads. */
const MASK_PREVIEW_OPACITY = 0.35;
const HISTORY_LIMIT = 100;
/** How much of the window the drawing fills when fitted. */
const FIT_MARGIN = 0.85;
const NUMBER = /^-?\d+(\.\d+)?/;

const lengthOf = (value: string | null): number | null => {
  const match = value ? NUMBER.exec(value.trim()) : null;
  return match ? Number(match[0]) : null;
};

const VIEWBOX_SEPARATOR = /[\s,]+/;

/** The file's own frame: its viewBox, else its width and height. */
const frameOf = (svg: string): paper.Rectangle => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  const box = (root.getAttribute("viewBox") ?? "")
    .split(VIEWBOX_SEPARATOR)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  if (box.length === 4 && box[2] > 0 && box[3] > 0) {
    return new paper.Rectangle(box[0], box[1], box[2], box[3]);
  }
  const width = lengthOf(root.getAttribute("width")) ?? 512;
  const height = lengthOf(root.getAttribute("height")) ?? 512;
  return new paper.Rectangle(0, 0, width, height);
};

/**
 * The file with its width and height set to its viewBox, so it loads in its
 * own units. paper.js maps a viewBox onto the width and height and ignores
 * preserveAspectRatio, so a file whose two disagree came in squashed. The
 * real width and height go back on save.
 */
const inOwnUnits = (svg: string, frame: paper.Rectangle): string => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  if (doc.querySelector("parsererror") || root.localName !== "svg") {
    return svg;
  }
  root.setAttribute("width", `${frame.width}`);
  root.setAttribute("height", `${frame.height}`);
  root.setAttribute(
    "viewBox",
    `${frame.x} ${frame.y} ${frame.width} ${frame.height}`
  );
  return new XMLSerializer().serializeToString(doc);
};

const isMaskSource = (item: paper.Item) =>
  item.name?.startsWith(MASK_SOURCE_PREFIX) ?? false;

const isPathLike = (
  item: paper.Item
): item is paper.Path | paper.CompoundPath =>
  item instanceof paper.Path || item instanceof paper.CompoundPath;

const colorString = (color: paper.Color | null): string | null =>
  color ? color.toCSS(true) : null;

/** Unite, subtract, intersect or exclude, folded up the stack from the bottom. */
const foldAll = (
  items: (paper.Path | paper.CompoundPath)[],
  op: Exclude<BooleanOp, "divide">
): paper.PathItem => {
  const [base, ...rest] = items;
  let result: paper.PathItem = base;
  for (const item of rest) {
    const next = result[op](item, { insert: false }) as paper.PathItem;
    if (result !== base) {
      result.remove();
    }
    result = next;
  }
  return result === base
    ? (base.clone({ insert: false }) as paper.PathItem)
    : result;
};

/**
 * Every region the shapes make, as its own shape: where they overlap and
 * where each stands alone (Illustrator's Divide). Each piece keeps the paint
 * of the topmost shape it came from.
 */
const divideAll = (
  items: (paper.Path | paper.CompoundPath)[]
): paper.PathItem[] => {
  let pieces: paper.PathItem[] = [
    items[0].clone({ insert: false }) as paper.PathItem,
  ];
  for (const item of items.slice(1)) {
    const next: paper.PathItem[] = [];
    let outside = item.clone({ insert: false }) as paper.PathItem;
    for (const piece of pieces) {
      const inside = piece.intersect(item, { insert: false }) as paper.PathItem;
      inside.copyAttributes(item, true);
      const rest = piece.subtract(item, { insert: false }) as paper.PathItem;
      const left = outside.subtract(piece, { insert: false }) as paper.PathItem;
      outside = left;
      next.push(inside, rest);
    }
    next.push(outside);
    pieces = next;
  }
  // A cut that left nothing is not a piece. A piece with a hole stays one
  // compound shape, so the hole stays a hole.
  return pieces.filter(
    (piece) => Math.abs((piece as paper.Path | paper.CompoundPath).area) > 1e-6
  );
};

/**
 * Every shape in a group as one compound path, for cutting with: a clip
 * takes a single outline, and an outlined word is one shape per letter.
 * Null when the group holds anything that isn't a shape.
 */
const joinedOutline = (group: paper.Group): paper.CompoundPath | null => {
  const shapes = group.getItems({
    match: (item: paper.Item) =>
      isPathLike(item) && !(item.parent instanceof paper.CompoundPath),
  }) as (paper.Path | paper.CompoundPath)[];
  const others = group.getItems({
    match: (item: paper.Item) =>
      !(item instanceof paper.Group || isPathLike(item)),
  });
  if (shapes.length === 0 || others.length > 0) {
    return null;
  }
  return new paper.CompoundPath({
    insert: false,
    pathData: shapes.map((shape) => shape.pathData).join(" "),
  });
};

/**
 * A group that only wraps the whole drawing (as most exported files have,
 * one or two deep) makes the whole drawing one item: every click picks it,
 * so nothing inside can be selected beside anything else. Such a group adds
 * nothing of its own, so its children move up into its place.
 */
const isPlainWrapper = (item: paper.Item | null): item is paper.Group =>
  item instanceof paper.Group &&
  !item.clipped &&
  !item.name &&
  item.opacity === 1 &&
  item.blendMode === "normal" &&
  item.matrix.isIdentity() &&
  !item.data?.grouped &&
  item.children.length > 0;

const unwrapPlainGroups = (root: paper.Item) => {
  while (root.children.length === 1 && isPlainWrapper(root.firstChild)) {
    const wrapper = root.firstChild;
    root.insertChildren(wrapper.index, [...wrapper.children]);
    wrapper.remove();
  }
};

export class SvgEditorEngine {
  readonly scope: paper.PaperScope;
  /** The file's frame in its own units: what is written back as viewBox. */
  frame: paper.Rectangle;
  private originalWidth: string | null;
  private originalHeight: string | null;
  /** The file's name, written back as its <title>. */
  private name: string | null;
  private readonly past: string[] = [];
  private future: string[] = [];
  private readonly listeners = new Set<() => void>();

  constructor(canvas: HTMLCanvasElement, svg: string) {
    installEffectsPreview();
    installLetterSpacing();
    this.scope = new paper.PaperScope();
    this.scope.setup(canvas);
    this.scope.settings.handleSize = 7;
    this.scope.settings.hitTolerance = 4;
    this.frame = frameOf(svg);
    const root = new DOMParser().parseFromString(
      svg,
      "image/svg+xml"
    ).documentElement;
    this.originalWidth = root.getAttribute("width");
    this.originalHeight = root.getAttribute("height");
    this.name = titleOf(root);
    const imported = this.scope.project.importSVG(
      inOwnUnits(masksToGroups(imagesToLinks(svg)), this.frame),
      {
        expandShapes: true,
        insert: true,
      }
    );
    // paper.js clips an imported file to its frame with a rectangle of its
    // own. It is not part of the drawing (the frame is written back on save),
    // and left in it would be picked, combined and clipped like a shape.
    if (imported instanceof paper.Group && imported.clipped) {
      imported.firstChild?.remove();
      imported.clipped = false;
    }
    unwrapPlainGroups(this.documentRoot);
    this.fadeMaskSources(true);
    this.adoptTextFonts(svg);
    this.fit();
  }

  /** Every text in the document, in the order the file writes them. */
  private get texts(): paper.PointText[] {
    return this.scope.project.getItems({
      class: paper.PointText,
    }) as paper.PointText[];
  }

  /**
   * The text's face at its weight, fetched and then drawn. A font's
   * stylesheet only declares its weights; the browser downloads one when a
   * page element uses it, and a canvas doesn't count, so without this a
   * bold (or any weight not yet on the page) drew in a fallback face.
   */
  private loadFace(text: paper.PointText) {
    const ref =
      typeof text.data.fontRef === "string" ? text.data.fontRef : null;
    const family = String(text.fontFamily ?? "");
    const weight = String(text.fontWeight ?? "normal");
    void (ref ? loadFontRefReady(ref) : Promise.resolve(false))
      .then(() =>
        family
          ? document.fonts.load(
              `${weight} 32px "${family}"`,
              text.content || "a"
            )
          : []
      )
      .catch(() => [])
      .then(() => {
        if (!this.life.closed) {
          this.scope.view.update();
          this.notify();
        }
      });
  }

  /**
   * Each text's font, from the file's notes (or a guess from its family
   * for a file not saved here), loaded so the canvas draws the real face.
   */
  private adoptTextFonts(svg: string) {
    const refs = textFontRefs(svg);
    const { texts } = this;
    adoptLetterSpacing(texts, svg);
    texts.forEach((text, i) => {
      const saved = refs[i];
      const ref = saved
        ? asFontRef(saved)
        : outlineSourceFor(String(text.fontFamily ?? ""));
      if (ref) {
        text.data.fontRef = ref;
      }
      this.loadFace(text);
    });
  }

  /** The SVG in the view, filling the canvas: the item's size on the board. */
  /** The drawing in the view with a margin round it, as on opening. */
  fit() {
    const { view } = this.scope;
    // Nothing to fit into yet (a stage not laid out): keep the zoom.
    if (view.viewSize.width <= 0 || view.viewSize.height <= 0) {
      return;
    }
    const scale =
      Math.min(
        view.viewSize.width / this.frame.width,
        view.viewSize.height / this.frame.height
      ) * FIT_MARGIN;
    view.zoom = scale;
    view.center = this.frame.center;
    this.viewChanged();
  }

  /**
   * The view set so the file's frame lies over `box` (in the canvas's own
   * pixels): the drawing opens exactly where its item is on the board.
   */
  placeOver(box: { height: number; width: number; x: number; y: number }) {
    const { view } = this.scope;
    if (view.viewSize.width <= 0 || view.viewSize.height <= 0) {
      return;
    }
    const zoom = Math.min(
      box.width / this.frame.width,
      box.height / this.frame.height
    );
    view.zoom = zoom;
    const want = new paper.Point(box.x + box.width / 2, box.y + box.height / 2);
    const middle = new paper.Point(
      view.viewSize.width / 2,
      view.viewSize.height / 2
    );
    view.center = this.frame.center.subtract(
      want.subtract(middle).divide(zoom)
    );
    this.viewChanged();
  }

  /**
   * A new viewBox. The file's width and height follow it in proportion when
   * they are plain numbers (so the picture keeps its scale), and are left
   * alone when they are a percentage or another unit.
   */
  setFrame(next: { height?: number; width?: number; x?: number; y?: number }) {
    const width = next.width ?? this.frame.width;
    const height = next.height ?? this.frame.height;
    if (!(width > 0 && height > 0)) {
      return;
    }
    this.checkpoint();
    const scaleSize = (value: string | null, ratio: number) => {
      const n = Number(value);
      return value !== null && Number.isFinite(n) && n > 0
        ? String(Math.round(n * ratio * 100) / 100)
        : value;
    };
    this.originalWidth = scaleSize(
      this.originalWidth,
      width / this.frame.width
    );
    this.originalHeight = scaleSize(
      this.originalHeight,
      height / this.frame.height
    );
    this.frame = new paper.Rectangle(
      next.x ?? this.frame.x,
      next.y ?? this.frame.y,
      width,
      height
    );
    this.viewChanged();
    this.notify();
  }

  /** The viewBox drawn tight round what is in the drawing. */
  fitFrameToDrawing() {
    const bounds = this.documentRoot.strokeBounds;
    if (bounds.width > 0 && bounds.height > 0) {
      const round = (n: number) => Math.round(n * 100) / 100;
      this.setFrame({
        height: round(bounds.height),
        width: round(bounds.width),
        x: round(bounds.x),
        y: round(bounds.y),
      });
    }
  }

  /** The canvas changed size (the window did). */
  resize(width: number, height: number) {
    if (width <= 0 || height <= 0) {
      return;
    }
    this.scope.view.viewSize = new paper.Size(width, height);
    this.viewChanged();
  }

  /** Zoom to `zoom`, keeping the project point `at` under the pointer. */
  zoomAt(zoom: number, at: paper.Point) {
    const { view } = this.scope;
    const before = view.zoom;
    view.zoom = Math.min(Math.max(zoom, 0.05), 64);
    view.center = at.add(view.center.subtract(at).multiply(before / view.zoom));
    this.viewChanged();
  }

  panBy(delta: paper.Point) {
    const { view } = this.scope;
    view.center = view.center.add(delta.divide(view.zoom));
    this.viewChanged();
  }

  private readonly viewListeners = new Set<() => void>();

  /** Called when the zoom or the scroll changes, for the artboard frame. */
  onView(listener: () => void): () => void {
    this.viewListeners.add(listener);
    return () => this.viewListeners.delete(listener);
  }

  private viewChanged() {
    for (const listener of this.viewListeners) {
      listener();
    }
  }

  activate() {
    this.scope.activate();
  }

  /** Set once the editor has closed, for work that finishes after. */
  private readonly life: { closed: boolean } = { closed: false };

  destroy() {
    this.life.closed = true;
    this.scope.project.clear();
    this.scope.view.remove();
  }

  /** Called after every change the UI should show (selection, paint, history). */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  // ---- History -------------------------------------------------------

  /** Records the document as it is now, before a change is made to it. */
  /** The document, its frame and its size, as one undo step. */
  private snapshot(): string {
    const { height, width, x, y } = this.frame;
    return JSON.stringify({
      frame: [x, y, width, height],
      height: this.originalHeight,
      project: this.scope.project.exportJSON(),
      width: this.originalWidth,
    });
  }

  checkpoint() {
    this.past.push(this.snapshot());
    if (this.past.length > HISTORY_LIMIT) {
      this.past.shift();
    }
    this.future = [];
  }

  get canUndo() {
    return this.past.length > 0;
  }

  get canRedo() {
    return this.future.length > 0;
  }

  undo() {
    const previous = this.past.pop();
    if (previous) {
      this.future.push(this.snapshot());
      this.restore(previous);
    }
  }

  redo() {
    const next = this.future.pop();
    if (next) {
      this.past.push(this.snapshot());
      this.restore(next);
    }
  }

  private restore(snapshot: string) {
    const step = JSON.parse(snapshot) as {
      frame: [number, number, number, number];
      height: string | null;
      project: string;
      width: string | null;
    };
    this.scope.project.clear();
    this.scope.project.importJSON(step.project);
    this.frame = new paper.Rectangle(...step.frame);
    this.originalWidth = step.width;
    this.originalHeight = step.height;
    this.viewChanged();
    // The groups entered were replaced by copies; start again from the top.
    this.inside = [];
    this.notify();
  }

  // ---- Selection -----------------------------------------------------

  /** Groups entered by double-click, outermost first (see enter). */
  private inside: paper.Item[] = [];

  /** The document's own top: the imported file's group, or the layer. */
  get documentRoot(): paper.Item {
    const layer = this.scope.project.activeLayer;
    const first = layer.firstChild;
    return first instanceof paper.Group && layer.children.length === 1
      ? first
      : layer;
  }

  /**
   * The items a click picks: the children of the group being worked inside,
   * or of the document's top when none has been entered.
   */
  get root(): paper.Item {
    return this.inside.at(-1) ?? this.documentRoot;
  }

  /** The file's name: its <title>, what a design tool and a screen reader call it. */
  get title(): string {
    return this.name ?? "";
  }

  setTitle(title: string) {
    this.name = title.trim() || null;
    this.notify();
  }

  /** The groups entered, outermost first, for a breadcrumb. */
  get path(): paper.Item[] {
    return [...this.inside];
  }

  /** Works inside a group: its children become what a click selects. */
  enter(group: paper.Item) {
    if (!(group instanceof paper.Group) || group.children.length === 0) {
      return false;
    }
    this.scope.project.deselectAll();
    this.inside.push(group);
    this.notify();
    return true;
  }

  /** Back out to `depth` groups deep (0 is the document's top). */
  exitTo(depth = this.inside.length - 1) {
    this.inside = this.inside.slice(0, Math.max(0, depth));
    this.scope.project.deselectAll();
    this.notify();
  }

  /**
   * The item a click on `hit` selects: the outermost one below the root, so
   * a click on a shape inside a group takes the group, as in any editor.
   * `deep` (the point tool) takes the shape itself.
   */
  pickable(hit: paper.Item, deep = false): paper.Item | null {
    if (deep) {
      return isPathLike(hit) ? hit : null;
    }
    if (!hit.isDescendant(this.root)) {
      return null;
    }
    let item: paper.Item | null = hit;
    while (item?.parent && item.parent !== this.root) {
      if (item.parent instanceof paper.Layer) {
        break;
      }
      item = item.parent;
    }
    return item && item !== this.root ? item : null;
  }

  get selection(): paper.Item[] {
    return (this.scope.project.selectedItems as paper.Item[]).filter(
      (item) => this.pickable(item) === item || isPathLike(item)
    );
  }

  /** The selected items at the level a click selects them, deduplicated. */
  get selectedTop(): paper.Item[] {
    const out = new Set<paper.Item>();
    for (const item of this.scope.project.selectedItems as paper.Item[]) {
      const top = this.pickable(item);
      if (top) {
        out.add(top);
      }
    }
    return [...out];
  }

  clearSelection() {
    this.scope.project.deselectAll();
    this.notify();
  }

  select(item: paper.Item, add = false) {
    if (!add) {
      this.scope.project.deselectAll();
    }
    item.selected = true;
    this.notify();
  }

  selectAll() {
    this.scope.project.deselectAll();
    for (const child of this.root.children) {
      child.selected = true;
    }
    this.notify();
  }

  // ---- Paint ---------------------------------------------------------

  /** The paint of the first selected shape, for the inspector to show. */
  get paint(): Paint | null {
    const [first] = this.selectedTop;
    if (!first) {
      return null;
    }
    // For a group, the first shape in it that is painted: not a clip path,
    // which has no paint of its own, and not an empty helper shape.
    const shape = isPathLike(first)
      ? first
      : (first.getItem({
          match: (item: paper.Item) =>
            isPathLike(item) &&
            !item.clipMask &&
            Boolean(item.fillColor || item.strokeColor),
        }) as paper.PathItem | null);
    const source = shape ?? first;
    return {
      fill: colorString(source.fillColor),
      opacity: first.opacity,
      stroke: colorString(source.strokeColor),
      strokeWidth: source.strokeWidth ?? 0,
    };
  }

  /** The one selected item when it is text, for the Font controls. */
  get text(): paper.PointText | null {
    const items = this.selectedTop;
    const [only] = items;
    return items.length === 1 && only instanceof paper.PointText ? only : null;
  }

  /**
   * Sets the selected text's font from the app's font picker: a font ref
   * ("g:Plus Jakarta Sans", "f:satoshi:Satoshi") or a family name. The ref
   * is kept on the text, so Convert to outlines reads that exact face, and
   * the face is loaded so the canvas draws it.
   */
  setTextFont(value: string | null) {
    const { text } = this;
    if (!(text && value)) {
      return;
    }
    this.checkpoint();
    const ref = asFontRef(value);
    text.fontFamily = parseFontRef(ref)?.family ?? ref;
    text.data.fontRef = ref;
    this.notify();
    this.loadFace(text);
  }

  /** Sets the selected text's family, size or weight. */
  setTextStyle(patch: {
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: string;
  }) {
    const { text } = this;
    if (!text) {
      return;
    }
    this.checkpoint();
    if (patch.fontFamily !== undefined) {
      text.fontFamily = patch.fontFamily;
    }
    if (patch.fontSize !== undefined && patch.fontSize > 0) {
      text.fontSize = patch.fontSize;
    }
    if (patch.fontWeight !== undefined) {
      text.fontWeight = patch.fontWeight;
    }
    this.notify();
    // A new weight (or family) is a face the page may not have yet.
    if (patch.fontWeight !== undefined || patch.fontFamily !== undefined) {
      this.loadFace(text);
    }
  }

  /** Whether the selection has text in it, at any depth. */
  get hasText(): boolean {
    return this.selectedTop.some(
      (item) =>
        item instanceof paper.PointText ||
        item.getItems({ class: paper.PointText }).length > 0
    );
  }

  /**
   * The selected text, and the text inside selected groups, turned into
   * shapes. Returns the families that couldn't be found; their text is
   * left as text.
   */
  async outlineText(): Promise<{ converted: number; missing: string[] }> {
    const texts = this.selectedTop.flatMap((item) =>
      item instanceof paper.PointText
        ? [item]
        : (item.getItems({ class: paper.PointText }) as paper.PointText[])
    );
    if (texts.length === 0) {
      return { converted: 0, missing: [] };
    }
    const results = await Promise.all(texts.map((text) => textToPath(text)));
    this.checkpoint();
    const missing = new Set<string>();
    let converted = 0;
    this.scope.project.deselectAll();
    results.forEach((result, i) => {
      const text = texts[i];
      if (typeof result === "string") {
        missing.add(result);
        return;
      }
      result.insertAbove(text);
      text.remove();
      result.selected = true;
      converted += 1;
    });
    this.notify();
    return { converted, missing: [...missing] };
  }

  /** Sets fill, stroke or stroke width on every selected shape. */
  setPaint(patch: Partial<Paint>) {
    const items = this.selectedTop;
    if (items.length === 0) {
      return;
    }
    this.checkpoint();
    for (const item of items) {
      if ("fill" in patch) {
        item.fillColor = patch.fill ? new paper.Color(patch.fill) : null;
      }
      if ("stroke" in patch) {
        item.strokeColor = patch.stroke ? new paper.Color(patch.stroke) : null;
        if (patch.stroke && !item.strokeWidth) {
          item.strokeWidth = 1;
        }
      }
      if (patch.strokeWidth !== undefined) {
        item.strokeWidth = patch.strokeWidth;
      }
      if (patch.opacity !== undefined) {
        item.opacity = patch.opacity;
      }
    }
    this.notify();
  }

  // ---- Arrange -------------------------------------------------------

  /**
   * An image placed in the middle of the artboard, linked to its address
   * (hosted on the board's storage, or anywhere else): at most half the
   * artboard wide, and selected. Resolves once it has loaded.
   */
  placeImage(url: string): Promise<boolean> {
    return new Promise((resolve) => {
      const raster = new paper.Raster({
        crossOrigin: "anonymous",
        insert: false,
      });
      raster.onLoad = () => {
        if (this.life.closed) {
          resolve(false);
          return;
        }
        this.checkpoint();
        const most = this.frame.width / 2;
        if (raster.width > most) {
          raster.scale(most / raster.width);
        }
        raster.position = this.frame.center;
        raster.data.href = url;
        this.root.addChild(raster);
        this.select(raster);
        resolve(true);
      };
      raster.onError = () => resolve(false);
      raster.source = url;
    });
  }

  /**
   * Lines the selected items up on one edge or centre: of the box round all
   * of them when two or more are selected, of the artboard when one is.
   */
  align(edge: AlignEdge) {
    const items = this.selectedTop;
    if (items.length === 0) {
      return;
    }
    const target =
      items.length === 1
        ? this.frame
        : items
            .slice(1)
            .reduce((box, item) => box.unite(item.bounds), items[0].bounds);
    this.checkpoint();
    for (const item of items) {
      const b = item.bounds;
      const shift = new paper.Point(
        {
          center: target.center.x - b.center.x,
          left: target.left - b.left,
          right: target.right - b.right,
        }[edge as "left" | "center" | "right"] ?? 0,
        {
          bottom: target.bottom - b.bottom,
          middle: target.center.y - b.center.y,
          top: target.top - b.top,
        }[edge as "top" | "middle" | "bottom"] ?? 0
      );
      item.position = item.position.add(shift);
    }
    this.notify();
  }

  deleteSelection() {
    const items = this.selectedTop;
    if (items.length === 0) {
      return;
    }
    this.checkpoint();
    for (const item of items) {
      item.remove();
    }
    this.notify();
  }

  forward() {
    this.reorder((item) => {
      const next = item.nextSibling;
      if (next) {
        item.insertAbove(next);
      }
    });
  }

  backward() {
    this.reorder((item) => {
      const previous = item.previousSibling;
      if (previous) {
        item.insertBelow(previous);
      }
    });
  }

  private reorder(step: (item: paper.Item) => void) {
    const items = this.selectedTop;
    if (items.length === 0) {
      return;
    }
    this.checkpoint();
    for (const item of items) {
      step(item);
    }
    this.notify();
  }

  group() {
    const items = this.sortedSelection();
    const top = items.at(-1);
    if (items.length < 2 || !top) {
      return;
    }
    this.checkpoint();
    const group = new paper.Group();
    // Made here on purpose: kept as a group when the file is reopened.
    group.data.grouped = true;
    group.insertAbove(top);
    group.addChildren(items);
    this.select(group);
  }

  ungroup() {
    const groups = this.selectedTop.filter(
      (item): item is paper.Group => item instanceof paper.Group
    );
    if (groups.length === 0) {
      return;
    }
    this.checkpoint();
    this.scope.project.deselectAll();
    for (const group of groups) {
      const children = [...group.children];
      for (const child of children) {
        child.insertBelow(group);
        child.selected = true;
      }
      group.remove();
    }
    this.notify();
  }

  /** Selected items in stacking order, bottom first, all with one parent. */
  private sortedSelection(): paper.Item[] {
    const items = this.selectedTop;
    const parent = items[0]?.parent;
    return items
      .filter((item) => item.parent === parent)
      .sort((a, b) => a.index - b.index);
  }

  // ---- Booleans ------------------------------------------------------

  /**
   * Combines the selected shapes. Unite, intersect and exclude fold them
   * together; subtract takes every shape above the bottom one away from it
   * (Illustrator's Minus Front); divide cuts them into separate pieces.
   */
  combine(op: BooleanOp) {
    const items = this.sortedSelection().filter(isPathLike);
    const top = items.at(-1);
    if (items.length < 2 || !top) {
      return false;
    }
    this.checkpoint();
    const made = op === "divide" ? divideAll(items) : [foldAll(items, op)];
    for (const shape of made) {
      shape.insertAbove(top);
    }
    for (const item of items) {
      item.remove();
    }
    this.scope.project.deselectAll();
    for (const shape of made) {
      shape.selected = true;
    }
    this.notify();
    return true;
  }

  // ---- Clipping and masking ------------------------------------------

  /** The top selected shape clips the rest: a clipping group. */
  /**
   * The top selected item cuts the rest to its outline: a clipping group.
   * The top can be a shape, an outlined word (a group of letters), or live
   * text, which is turned into letters first, so an image can be cut to a
   * word. Returns what went wrong, or null.
   */
  async clip(): Promise<string | null> {
    const items = this.sortedSelection();
    const top = items.at(-1);
    if (items.length < 2 || !top) {
      return "Select the item to cut and, on top, the shape or text to cut it with";
    }
    let cutter: paper.PathItem | null = isPathLike(top) ? top : null;
    if (top instanceof paper.PointText) {
      const letters = await textToPath(top);
      if (typeof letters === "string") {
        return `Couldn't find ${letters} to cut with. Choose another font, or outline the text first.`;
      }
      cutter = joinedOutline(letters);
    } else if (top instanceof paper.Group) {
      cutter = joinedOutline(top);
    }
    if (!cutter) {
      return "The top item has to be a shape, a word or text to clip with";
    }
    this.checkpoint();
    const group = new paper.Group();
    group.insertAbove(top);
    if (cutter !== top) {
      cutter.copyAttributes(top, false);
      top.remove();
    }
    group.addChildren([cutter, ...items.slice(0, -1)]);
    group.clipped = true;
    this.select(group);
    return null;
  }

  /** The top selected item masks the rest by its lightness, as SVG masks do. */
  mask() {
    const items = this.sortedSelection();
    const top = items.at(-1);
    if (items.length < 2 || !top) {
      return false;
    }
    this.checkpoint();
    const n = Date.now().toString(36);
    const wrapper = new paper.Group({ name: `${MASK_PREFIX}${n}` });
    wrapper.insertAbove(top);
    const body = new paper.Group({ name: `${MASK_BODY_PREFIX}${n}` });
    body.addChildren(items.slice(0, -1));
    const source = new paper.Group({ name: `${MASK_SOURCE_PREFIX}${n}` });
    source.addChild(top);
    wrapper.addChildren([source, body]);
    source.data.realOpacity = source.opacity;
    source.opacity = MASK_PREVIEW_OPACITY;
    this.select(wrapper);
    return true;
  }

  /** Takes a clip or mask off the selected group, keeping its shapes. */
  release() {
    const groups = this.selectedTop.filter(
      (item): item is paper.Group => item instanceof paper.Group
    );
    const clipped = groups.filter((g) => g.clipped);
    const masked = groups.filter((g) => g.name?.startsWith(MASK_PREFIX));
    if (clipped.length + masked.length === 0) {
      return false;
    }
    this.checkpoint();
    this.scope.project.deselectAll();
    for (const group of clipped) {
      group.clipped = false;
      const clipper = group.firstChild;
      clipper.clipMask = false;
      for (const child of [...group.children]) {
        child.insertBelow(group);
        child.selected = true;
      }
      group.remove();
    }
    for (const wrapper of masked) {
      for (const part of [...wrapper.children]) {
        if (isMaskSource(part)) {
          part.opacity = part.data.realOpacity ?? 1;
        }
        for (const child of [...part.children]) {
          child.insertBelow(wrapper);
          child.selected = true;
        }
      }
      wrapper.remove();
    }
    this.notify();
    return true;
  }

  // ---- Masks shown faded while editing --------------------------------

  private fadeMaskSources(fade: boolean) {
    const sources = this.scope.project.getItems({
      match: (item: paper.Item) => isMaskSource(item),
    }) as paper.Item[];
    for (const source of sources) {
      if (fade) {
        source.data.realOpacity = source.opacity;
        source.opacity = MASK_PREVIEW_OPACITY;
      } else {
        source.opacity = source.data.realOpacity ?? 1;
      }
    }
  }

  // ---- Export --------------------------------------------------------

  /** The document as an SVG file, in the file's own frame and size. */
  toSvg(): string {
    const selected = [...(this.scope.project.selectedItems as paper.Item[])];
    this.scope.project.deselectAll();
    this.fadeMaskSources(false);
    // Images are written as links (their hosted address), not packed in;
    // saving packs them for the board (svgImages.ts) and keeps the link.
    const element = this.scope.project.exportSVG({
      asString: false,
      bounds: this.frame,
      embedImages: false,
    }) as SVGSVGElement;
    this.fadeMaskSources(true);
    for (const item of selected) {
      item.selected = true;
    }
    element.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    element.setAttribute(
      "viewBox",
      `${this.frame.x} ${this.frame.y} ${this.frame.width} ${this.frame.height}`
    );
    element.setAttribute("width", this.originalWidth ?? `${this.frame.width}`);
    element.setAttribute(
      "height",
      this.originalHeight ?? `${this.frame.height}`
    );
    // Which font each text is in, so the file reopens in the same faces.
    tagTextFonts(element, this.texts);
    // Blur, grain, dither and posterize, as real filters (effects.ts).
    writeFilters(element);
    tidySvg(element, this.name);
    return groupsToMasks(new XMLSerializer().serializeToString(element));
  }
}
