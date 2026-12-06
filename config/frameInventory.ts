import { containedBy, type GraphBox } from "./graph.js";
import { printLabel, printSpecOf } from "./printSize.js";

/**
 * A board's frames as an inventory: name, size, what is in each, and where
 * each one stands.
 *
 * Shared by the editor's Frames panel and the admin's list of every frame on
 * every board (GET /api/boards?frames=1), so both say the same thing about
 * the same frame. Status and tags live in the frame's own `config`, so they
 * need no column and save with the arrangement like every other setting.
 */

export const FRAME_STATUSES = ["draft", "review", "approved", "final"] as const;
export type FrameStatus = (typeof FRAME_STATUSES)[number];

export const FRAME_STATUS_LABELS: Record<FrameStatus, string> = {
  approved: "Approved",
  draft: "Draft",
  final: "Final",
  review: "In review",
};

/** The most tags a frame keeps, and the longest one. */
const MAX_TAGS = 12;
// Room for a brand tag: "brand:" and a kit's id (config/brandTags.ts).
const MAX_TAG_LENGTH = 48;

export interface InventoryBox extends GraphBox {
  body: string | null;
  config: Record<string, unknown> | null;
  id: string;
  kind: string;
}

export interface FrameEntry {
  /** How many items sit in the frame. */
  count: number;
  height: number;
  id: string;
  /** The typed name, or "Untitled frame". */
  name: string;
  /** "8×10 in · 300 DPI" for a frame given a print size, else null. */
  print: string | null;
  status: FrameStatus;
  tags: string[];
  /** A picture from inside the frame, for a thumbnail; null when there is none. */
  thumb: string | null;
  width: number;
}

/** A frame in the admin's list of every frame, with the board it is on. */
export interface InventoryFrame extends FrameEntry {
  boardId: string;
  boardTitle: string;
  updatedAt: string;
}

const isStatus = (value: unknown): value is FrameStatus =>
  typeof value === "string" &&
  (FRAME_STATUSES as readonly string[]).includes(value);

/** A frame's status; a frame never given one is a draft. */
export const statusOf = (
  config: Record<string, unknown> | null
): FrameStatus => (isStatus(config?.status) ? config.status : "draft");

/** Tags as typed: trimmed, lowercased, deduplicated and capped. */
export const cleanTags = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) {
    return [];
  }
  const tags = raw
    .filter((tag): tag is string => typeof tag === "string")
    .map((tag) => tag.trim().toLowerCase().slice(0, MAX_TAG_LENGTH))
    .filter(Boolean);
  return [...new Set(tags)].slice(0, MAX_TAGS);
};

/** Splits "logo, print,  q4" into tags. */
export const parseTagInput = (text: string): string[] =>
  cleanTags(text.split(","));

export const frameName = (frame: { body: string | null }): string =>
  frame.body?.trim() || "Untitled frame";

const printOf = (title: string | null): string | null => {
  const spec = printSpecOf(title);
  return spec ? printLabel(spec) : null;
};

/**
 * Every frame on a board, in reading order: top to bottom, then left to right,
 * which is how a board of frames is laid out and looked through.
 */
export const framesOf = <T extends InventoryBox>(
  items: readonly T[],
  pictureOf: (item: T) => string | null
): FrameEntry[] =>
  items
    .filter((item) => item.kind === "frame")
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((frame) => {
      const inside = containedBy(frame, items);
      const thumb =
        inside.map(pictureOf).find((url): url is string => Boolean(url)) ??
        null;
      return {
        count: inside.length,
        height: Math.round(frame.height),
        id: frame.id,
        name: frameName(frame),
        print: printOf(frame.body),
        status: statusOf(frame.config),
        tags: cleanTags(frame.config?.tags),
        thumb,
        width: Math.round(frame.width),
      };
    });

/** Whether a frame matches a search: its name or any tag, ignoring case. */
export const matchesQuery = (
  entry: Pick<FrameEntry, "name" | "tags">,
  query: string
): boolean => {
  const q = query.trim().toLowerCase();
  return (
    !q ||
    entry.name.toLowerCase().includes(q) ||
    entry.tags.some((tag) => tag.includes(q))
  );
};
