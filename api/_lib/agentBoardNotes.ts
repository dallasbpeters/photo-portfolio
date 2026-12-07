import { containedBy } from "../../config/graph.js";
import { itemWords } from "../../config/itemWords.js";
import type { Sql } from "./assetLibrary.js";
import { read } from "./mcpBoardTools.js";

/**
 * A board's words, for an agent set to work on it: every note, text and
 * component's typed words, with the frame each sits in, in reading order.
 * Put straight into the task, so the agent starts from the brief the board
 * holds rather than only if it thinks to read the board first. Before this,
 * an agent built pages from a board of forty notes without looking at one.
 */

/** Each item's words, up to this many characters. */
const PER_ITEM = 1200;
/** All of them, up to this many, so a huge board can't crowd out the task. */
const TOTAL = 16_000;

export const boardNotes = async (
  sql: Sql,
  boardId: string
): Promise<string> => {
  const items = await read(sql, boardId);
  const frames = items.filter((item) => item.kind === "frame");
  const frameOf = new Map<string, string>();
  for (const frame of frames) {
    for (const inside of containedBy(frame, items)) {
      frameOf.set(inside.id, frame.body?.trim() || "Untitled frame");
    }
  }
  const lines: string[] = [];
  let used = 0;
  const ordered = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const item of ordered) {
    if (item.kind === "frame") {
      continue;
    }
    const words = itemWords(item, PER_ITEM)?.trim();
    if (!words) {
      continue;
    }
    const where = frameOf.get(item.id);
    const line = `- (${item.kind}${where ? `, in "${where}"` : ""}, id ${item.id}) ${words.replaceAll("\n", " / ")}`;
    if (used + line.length > TOTAL) {
      lines.push("- …and more: read_board shows the rest.");
      break;
    }
    lines.push(line);
    used += line.length;
  }
  return lines.length > 0
    ? `The board's notes and words. They are your brief: read every one and build from them.\n${lines.join("\n")}`
    : "";
};
