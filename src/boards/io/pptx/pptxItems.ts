import { isFontFamilyName } from "../../../../config/fontRef";
import { normalizeTextStyle } from "../../../../config/textStyle";
import { withVisitorText } from "../../../../config/visitorText";
import { BLANK_ITEM } from "../../../components/admin/boardEditor/placement";
import type { BoardItem } from "../../../types";
import { font } from "../../creative/layoutKit";
import type { DrawingConfig } from "../../drawing/drawing";
import { newItemId } from "../newItemId";
import type {
  PptxBox,
  PptxDeck,
  PptxElement,
  PptxParagraph,
  PptxShape,
  PptxSlide,
  PptxText,
} from "./pptxModel";

/**
 * A slide read from a PowerPoint file (readPptx.ts) as a frame on the board,
 * every part of it a layer to edit. The slide's own words are opened to
 * clients; what comes from the template under it is not.
 */

/** How wide a slide is on the board. */
export const SLIDE_WIDTH = 1920;
const POINT = 12_700;
/** About how wide a letter is, in em. */
const LETTER = 0.55;
const BOLD = 700;
const NORMAL = 400;
/** How much room a flat line is given, to take hold of. */
const GRIP = 8;
const CLEAR = "#00000000";
const EDGES = /^(\s*)([\s\S]*?)(\s*)$/;
const LABELS: Record<string, string> = {
  ctrTitle: "Title",
  subTitle: "Subtitle",
  title: "Title",
};

export interface SlideOptions {
  /** A face's name in PowerPoint, as a font the board can load. */
  fontOf: (name: string | null) => string | null;
  /** Where a picture in the file was stored; null when it could not be. */
  pictureUrl: (path: string) => string | null;
}

/** A name as a Google family, which most template faces are. */
export const googleFont = (name: string): string | null =>
  isFontFamilyName(name) ? `g:${name}` : null;

const marked = (text: string, mark: string): string => {
  const [, before = "", words = "", after = ""] = EDGES.exec(text) ?? [];
  return words && mark ? `${before}${mark}${words}${mark}${after}` : text;
};

/** The words as the board keeps them (config/richText.ts). */
export const bodyOf = (
  paragraphs: PptxParagraph[],
  allBold: boolean,
  allItalic: boolean
): string =>
  paragraphs
    .map(({ bullet, runs }) => {
      const words = runs
        .map(({ bold, italic, text }) => {
          const mark = `${bold && !allBold ? "**" : ""}${italic && !allItalic ? "*" : ""}`;
          // A mark can't reach over a line break, so each line has its own.
          return text
            .split("\n")
            .map((line) => marked(line, mark))
            .join("\n");
        })
        .join("");
      return bullet && words.trim() ? `• ${words}` : words;
    })
    .join("\n")
    .trimEnd();

/**
 * The box, tall enough for its words: PowerPoint lets them run past the edge,
 * and the board cuts them off there. It grows away from the edge they hang on.
 */
const fitted = (text: PptxText, k: number): PptxBox => {
  const { box } = text;
  const size = text.size * POINT;
  const across = Math.max(1, Math.floor(box.width / (size * LETTER)));
  const lines = text.paragraphs
    .flatMap((p) =>
      p.runs
        .map((run) => run.text)
        .join("")
        .split("\n")
    )
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / across)), 0);
  const height = Math.max(box.height, lines * size * text.lineHeight + 1 / k);
  const grown = height - box.height;
  const up = { bottom: grown, middle: grown / 2, top: 0 }[text.valign];
  return { ...box, height, y: box.y - up };
};

const textParts = (text: PptxText, k: number, options: SlideOptions) => {
  const runs = text.paragraphs
    .flatMap((p) => p.runs)
    .filter((run) => run.text.trim());
  const allBold = runs.every((run) => run.bold);
  const allItalic = runs.every((run) => run.italic);
  return {
    body: bodyOf(text.paragraphs, allBold, allItalic),
    fontSize: font(text.size * POINT * k),
    kind: "text" as const,
    textStyle: normalizeTextStyle({
      align: text.align,
      color: text.color,
      family: options.fontOf(text.font),
      italic: allItalic,
      letterSpacing: text.spacing || null,
      lineHeight: text.lineHeight,
      transform: text.cap ? "uppercase" : null,
      verticalAlign: text.valign,
      weight: allBold ? BOLD : NORMAL,
    }),
  };
};

/** A freeform's outline, in the layer's own units. */
const pathOf = (shape: PptxShape, width: number, height: number) =>
  (shape.outline ?? [])
    .map(
      ({ op, points }) =>
        op +
        points
          .map((n, i) => Math.round(n * (i % 2 ? height : width) * 100) / 100)
          .join(" ")
    )
    .join(" ");

const drawingOf = (shape: PptxShape, box: PptxBox, k: number) => {
  const config: DrawingConfig = {
    fill: shape.fill,
    opacity: 1,
    stroke: shape.stroke ?? CLEAR,
    strokeWidth: shape.stroke
      ? Math.max(1, Math.round(shape.strokeWidth * k))
      : 0,
    tool: shape.tool,
  };
  if (shape.tool === "rounded") {
    config.radius = Math.round(shape.radius * Math.min(box.width, box.height));
  }
  if (shape.tool === "vector") {
    config.d = pathOf(shape, box.width, box.height);
    config.viewHeight = box.height;
    config.viewWidth = box.width;
  }
  if (!shape.ends) {
    return { box, config };
  }
  // A flat line has no height to take hold of, so it runs through the middle
  // of a box that has some.
  const [x1, y1, x2, y2] = shape.ends;
  const room = Math.max(GRIP, config.strokeWidth * GRIP);
  const [flat, upright] = [box.height < room, box.width < room];
  config.points = [
    { x: upright ? 0.5 : x1, y: flat ? 0.5 : y1 },
    { x: upright ? 0.5 : x2, y: flat ? 0.5 : y2 },
  ];
  return {
    box: {
      height: flat ? room : box.height,
      width: upright ? room : box.width,
      x: upright ? box.x + (box.width - room) / 2 : box.x,
      y: flat ? box.y + (box.height - room) / 2 : box.y,
    },
    config,
  };
};

const placed = (box: PptxBox) => ({
  height: Math.max(1, Math.round(box.height)),
  width: Math.max(1, Math.round(box.width)),
  x: Math.round(box.x),
  y: Math.round(box.y),
});

/** One frame, then its layers from back to front. */
export const slideItems = (
  deck: PptxDeck,
  slide: PptxSlide,
  origin: { x: number; y: number },
  z: number,
  options: SlideOptions
): BoardItem[] => {
  const k = SLIDE_WIDTH / deck.width;
  const frame: BoardItem = {
    ...BLANK_ITEM,
    ...origin,
    body: slide.name,
    config: { designed: true },
    height: Math.round(deck.height * k),
    id: newItemId(),
    kind: "frame",
    width: SLIDE_WIDTH,
    z,
  };
  // Held by its frame by name, so a shape that runs off the slide stays in it.
  const held = { frame: frame.id };
  const onBoard = (box: PptxBox): PptxBox => ({
    height: box.height * k,
    width: box.width * k,
    x: origin.x + box.x * k,
    y: origin.y + box.y * k,
  });

  const layerOf = (el: PptxElement): Partial<BoardItem> | null => {
    const box = onBoard(el.kind === "text" ? fitted(el, k) : el.box);
    if (el.kind === "picture") {
      const url = options.pictureUrl(el.path);
      return url
        ? {
            ...placed(box),
            config: held,
            imageUrl: url,
            kind: "reference",
            thumbUrl: url,
          }
        : null;
    }
    if (el.kind === "shape") {
      const drawn = drawingOf(el, box, k);
      return {
        ...placed(drawn.box),
        config: { ...drawn.config, ...held },
        kind: "drawing",
      };
    }
    const text = { ...placed(box), ...textParts(el, k, options), config: held };
    const label = LABELS[el.role ?? ""];
    return el.own
      ? {
          ...text,
          config: {
            ...withVisitorText(text, true),
            ...(label ? { visitorLabel: label } : {}),
          },
        }
      : text;
  };

  const ground: PptxElement = {
    box: { height: deck.height, width: deck.width, x: 0, y: 0 },
    fill: slide.background,
    kind: "shape",
    radius: 0,
    rotation: 0,
    stroke: null,
    strokeWidth: 0,
    tool: "rect",
  };
  const layers = [ground, ...slide.elements].flatMap((el) => {
    const layer = layerOf(el);
    return layer ? [{ layer, turn: el.rotation }] : [];
  });
  return [
    frame,
    ...layers.map(
      ({ layer, turn }, i) =>
        ({
          ...BLANK_ITEM,
          ...layer,
          id: newItemId(),
          ...(turn ? { rotation: turn } : {}),
          z: z + i + 1,
        }) as BoardItem
    ),
  ];
};
