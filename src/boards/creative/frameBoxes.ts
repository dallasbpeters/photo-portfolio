import { isCopyRole } from "../../../config/copyRoles";
import type { BoardItem } from "../../types";
import type { Roles } from "./roles";

/**
 * A frame's text boxes as the Brand panel's writer is given them
 * (api/_lib/frameCopy.ts): each one's words, size, place in the frame and
 * job, in reading order (top to bottom, then left to right). The job is the
 * layer's own label when it has one (a frame made from a layout); else the
 * panel's guess (roles.ts) as a hint; else none, for the writer to tell.
 */

export interface FrameBox {
  id: string;
  role: string;
  size: number;
  text: string;
  x: number;
  y: number;
}

/** Lines within this many pixels count as one row. */
const ROW = 12;

const guessed = (item: BoardItem, roles: Roles): string => {
  if (roles.headline?.id === item.id) {
    return "headline";
  }
  if (roles.body?.id === item.id) {
    return "body";
  }
  return roles.cta?.id === item.id ? "cta" : "";
};

export const boxesOf = (
  frame: { x: number; y: number },
  layers: BoardItem[],
  roles: Roles
): FrameBox[] =>
  layers
    .filter((l) => l.kind === "text" && (l.body ?? "").trim())
    .map((l) => {
      const own = l.config?.copyRole;
      return {
        id: l.id,
        role: isCopyRole(own) ? own : guessed(l, roles),
        size: Math.round(l.fontSize ?? 0),
        text: l.body ?? "",
        x: Math.round(l.x - frame.x),
        y: Math.round(l.y - frame.y),
      };
    })
    .sort((a, b) => (Math.abs(a.y - b.y) <= ROW ? a.x - b.x : a.y - b.y));

/** The box a variant is shown by: the headline, else the biggest type. */
export const leadBox = (boxes: FrameBox[]): FrameBox | null =>
  boxes.find((b) => b.role === "headline") ??
  [...boxes].sort((a, b) => b.size - a.size)[0] ??
  null;
