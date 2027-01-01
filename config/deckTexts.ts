import { normalizeTextStyle, type TextStyle } from "./textStyle.ts";

/**
 * A client's own text elements in a copy of a card, letterhead or deck
 * (db/patches/088). Each one is a single line or a block the client added:
 * where it sits on its frame, how big it is, and its words. The copy's
 * texts take the place of the design's own open text layers.
 */
export interface DeckText {
  body: string;
  fontSize: number | null;
  /** The frame (side or page) it is on. */
  frameId: string;
  /** The design's text layer it came from, if any. */
  from?: string;
  height: number;
  id: string;
  textStyle: TextStyle | null;
  width: number;
  x: number;
  y: number;
}

export const MAX_DECK_TEXTS = 120;
const MAX_TEXT = 4000;
const ID = /^[\w-]{1,64}$/;
const NUL = /\0/g;
const LIMIT = 100_000;

const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) < LIMIT
    ? value
    : null;

const one = (raw: unknown, frames?: ReadonlySet<string>): DeckText | null => {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const o = raw as Record<string, unknown>;
  const { body, frameId, from, id } = o;
  const [x, y, width, height] = [o.x, o.y, o.width, o.height].map(num);
  const okId = typeof id === "string" && ID.test(id);
  const okFrame =
    typeof frameId === "string" &&
    ID.test(frameId) &&
    (!frames || frames.has(frameId));
  if (
    !(okId && okFrame && typeof body === "string") ||
    x === null ||
    y === null ||
    !width ||
    !height ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  const size = num(o.fontSize);
  return {
    body: body.replace(NUL, "").slice(0, MAX_TEXT),
    fontSize: size && size > 0 ? size : null,
    frameId,
    height,
    id,
    ...(typeof from === "string" && ID.test(from) ? { from } : {}),
    textStyle: normalizeTextStyle(o.textStyle),
    width,
    x,
    y,
  };
};

/**
 * A copy's text elements as they may be kept: on the design's own frames
 * (`frames`), each with a box and words. Null: the copy has none of its
 * own yet, and shows the design's text split into lines.
 */
export const cleanTexts = (
  raw: unknown,
  frames?: ReadonlySet<string>
): DeckText[] | null => {
  if (!Array.isArray(raw)) {
    return null;
  }
  const seen = new Set<string>();
  const texts: DeckText[] = [];
  for (const item of raw.slice(0, MAX_DECK_TEXTS)) {
    const text = one(item, frames);
    if (text && !seen.has(text.id)) {
      seen.add(text.id);
      texts.push(text);
    }
  }
  return texts;
};
