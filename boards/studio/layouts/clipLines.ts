/**
 * Lines cut to the room there is, the last one ended with an ellipsis, for
 * a block of words (a body, a caption) that doesn't fit even after it came
 * down in size. Cut short, it still reads; left out, the layout looks
 * broken.
 */

const ELLIPSIS = "…";
const LAST_WORD = /\s*\S+$/;
const TRAILING = /[\s,.;:]+$/;

export const clipLines = (
  lines: string[],
  measure: (text: string) => number,
  room: {
    lead: number;
    lineH: number;
    maxH?: number;
    maxLines?: number;
    w: number;
  }
): string[] => {
  const byHeight =
    room.maxH === undefined
      ? lines.length
      : Math.floor((room.maxH - room.lineH) / room.lead) + 1;
  const count = Math.min(lines.length, room.maxLines ?? lines.length, byHeight);
  if (count < 1) {
    return [];
  }
  if (count === lines.length) {
    return lines;
  }
  const kept = lines.slice(0, count);
  let last = kept[count - 1] ?? "";
  while (last && measure(`${last}${ELLIPSIS}`) > room.w) {
    const shorter = last.replace(LAST_WORD, "");
    if (shorter === last) {
      break;
    }
    last = shorter;
  }
  kept[count - 1] = `${last.replace(TRAILING, "")}${ELLIPSIS}`;
  return kept;
};
