import { newItemId } from "../../boards/io/newItemId";
import { DEFAULT_TEXT_FONT_SIZE } from "../../config/canvas";
import type { DeckText } from "../../config/deckTexts";
import { containedBy } from "../../config/graph";
import { DEFAULT_LINE_HEIGHT } from "../../config/textStyle";
import { isVisitorText } from "../../config/visitorText";
import type { BoardItem } from "../../types";
import { BLANK_ITEM } from "../admin/boardEditor/placement";

/**
 * A client's text in a copy of a design, as elements of its own: each line
 * of the design's open words one element, to change, move or take away,
 * and any they add. The design's open text layers are replaced by them;
 * everything else stays the studio's.
 */

/** A design's text layer that a copy's elements take the place of. */
const isOpenText = (item: BoardItem) =>
  item.kind === "text" && isVisitorText(item);

/** One line's height, in canvas units, for a layer's size and leading. */
const lineHeightOf = (layer: Pick<BoardItem, "fontSize" | "textStyle">) =>
  (layer.fontSize ?? DEFAULT_TEXT_FONT_SIZE) *
  (layer.textStyle?.lineHeight ?? DEFAULT_LINE_HEIGHT);

const frameOf = (layer: BoardItem, frames: BoardItem[], all: BoardItem[]) =>
  frames.find((frame) =>
    containedBy(frame, all).some((i) => i.id === layer.id)
  );

/**
 * The design's open words split into lines, one element each, where each
 * line was drawn. `words` are a copy's words from before it had elements.
 */
export const linesOf = (
  design: BoardItem[],
  words: Record<string, string> = {}
): DeckText[] => {
  const frames = design.filter((item) => item.kind === "frame");
  return design.filter(isOpenText).flatMap((layer) => {
    const frame = frameOf(layer, frames, design);
    const body = words[layer.id] ?? layer.body ?? "";
    if (!frame) {
      return [];
    }
    const step = lineHeightOf(layer);
    const lines = body.split("\n");
    return lines.flatMap((line, index) =>
      line.trim()
        ? [
            {
              body: line,
              fontSize: layer.fontSize,
              frameId: frame.id,
              from: layer.id,
              height: Math.ceil(step),
              id: lines.length === 1 ? layer.id : `${layer.id}-l${index}`,
              textStyle: layer.textStyle ?? null,
              width: layer.width,
              x: layer.x,
              y: Math.round(layer.y + step * index),
            },
          ]
        : []
    );
  });
};

/** The design with a copy's text elements in place of its open words. */
export const withTexts = (
  design: BoardItem[],
  texts: DeckText[]
): BoardItem[] => {
  const byId = new Map(design.map((item) => [item.id, item]));
  const top = Math.max(0, ...design.map((item) => item.z ?? 0));
  const own = texts.map((text, index): BoardItem => {
    const source = text.from ? byId.get(text.from) : undefined;
    return {
      ...BLANK_ITEM,
      ...source,
      body: text.body,
      fontSize: text.fontSize,
      height: text.height,
      id: text.id,
      kind: "text",
      textStyle: text.textStyle,
      width: text.width,
      x: text.x,
      y: text.y,
      z: source?.z ?? top + 1 + index,
    } as BoardItem;
  });
  return [...design.filter((item) => !isOpenText(item)), ...own];
};

/**
 * A new line for a frame: in the look of the last text on it, set just
 * under it, else in the middle of the frame.
 */
export const newDeckText = (frame: BoardItem, texts: DeckText[]): DeckText => {
  const onFrame = texts.filter((text) => text.frameId === frame.id);
  const last = onFrame.reduce<DeckText | undefined>(
    (low, text) => (!low || text.y > low.y ? text : low),
    undefined
  );
  const fontSize =
    last?.fontSize ?? Math.max(8, Math.round(frame.height * 0.06));
  const height = Math.ceil(
    fontSize * (last?.textStyle?.lineHeight ?? DEFAULT_LINE_HEIGHT)
  );
  const width = last?.width ?? Math.round(frame.width * 0.6);
  const below = last ? last.y + last.height : frame.y + frame.height / 2;
  const y = Math.min(below, frame.y + frame.height - height);
  return {
    body: "New text",
    fontSize,
    frameId: frame.id,
    height,
    id: newItemId(),
    ...(last?.from ? { from: last.from } : {}),
    textStyle: last?.textStyle ?? null,
    width,
    x: last?.x ?? Math.round(frame.x + (frame.width - width) / 2),
    y: Math.round(y),
  };
};

/** A text element moved by (dx, dy), kept inside its frame. */
export const movedText = (
  text: DeckText,
  frame: Pick<BoardItem, "height" | "width" | "x" | "y">,
  dx: number,
  dy: number
): DeckText => ({
  ...text,
  x: Math.round(
    Math.min(
      Math.max(text.x + dx, frame.x),
      frame.x + frame.width - Math.min(text.width, frame.width)
    )
  ),
  y: Math.round(
    Math.min(
      Math.max(text.y + dy, frame.y),
      frame.y + frame.height - Math.min(text.height, frame.height)
    )
  ),
});
