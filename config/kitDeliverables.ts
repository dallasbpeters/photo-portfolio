/**
 * The brand's deliverables made on a board: a flyer cover, a poster, a social
 * post. Each is a frame or a picture on a board, named by its type, and kept
 * as a link, so the brand guide shows it live and an edit on the board is
 * what the guide shows. A checklist line that names the type answers to it.
 *
 * Shared by the API (to check what is stored) and the client.
 */

export interface KitDeliverable {
  boardId: string;
  /** The frame or picture on the board. */
  itemId: string;
  /** Its type, as the studio named it: "Flyer cover". */
  label: string;
  /**
   * What the studio calls this one: "Vin's card". Shown in place of the
   * type; the type still sorts it and decides how it prints.
   */
  name?: string;
}

/** What a deliverable is called on screen: its own name, else its type. */
export const deliverableName = (d: Pick<KitDeliverable, "label" | "name">) =>
  d.name || d.label;

/** A name as stored: trimmed, at most 120 characters, or none. */
export const cleanDeliverableName = (value: unknown): string | undefined => {
  const name = typeof value === "string" ? value.trim().slice(0, MAX_NAME) : "";
  return name || undefined;
};

/** Types offered first; any other name may be typed in. */
export const DELIVERABLE_TYPES = [
  "Flyer cover",
  "Poster",
  "Social post",
  "Business card",
  "Letterhead",
  "Brochure",
  "Email header",
  "Presentation slide",
  "Signage",
  "Packaging",
] as const;

const ID = /^[\w-]{1,100}$/;
const MAX_DELIVERABLES = 200;
const MAX_LABEL = 60;
const MAX_NAME = 120;
const WORDS = /[a-z0-9]+/g;
const PLURAL = /s$/;

export const deliverableKey = (d: Pick<KitDeliverable, "boardId" | "itemId">) =>
  `${d.boardId}:${d.itemId}`;

/** A stored list, checked: bad entries are dropped, never thrown on. */
export const cleanKitDeliverables = (value: unknown): KitDeliverable[] => {
  const kept = new Map<string, KitDeliverable>();
  for (const raw of Array.isArray(value) ? value : []) {
    if (!raw || typeof raw !== "object") {
      continue;
    }
    const {
      boardId,
      itemId,
      label,
      name: own,
    } = raw as Record<string, unknown>;
    const name =
      typeof label === "string" ? label.trim().slice(0, MAX_LABEL) : "";
    if (
      typeof boardId === "string" &&
      ID.test(boardId) &&
      typeof itemId === "string" &&
      ID.test(itemId) &&
      name
    ) {
      const named = cleanDeliverableName(own);
      const one: KitDeliverable = {
        boardId,
        itemId,
        label: name,
        ...(named ? { name: named } : {}),
      };
      kept.set(deliverableKey(one), one);
    }
    if (kept.size >= MAX_DELIVERABLES) {
      break;
    }
  }
  return [...kept.values()];
};

/** Words that say little about what a thing is. */
const LOOSE = new Set([
  "and",
  "brand",
  "cover",
  "design",
  "for",
  "layout",
  "media",
  "set",
  "template",
  "the",
]);

const wordsOf = (text: string): string[] =>
  (text.toLowerCase().match(WORDS) ?? [])
    .map((word) => word.replace(PLURAL, ""))
    .filter((word) => word.length > 2 && !LOOSE.has(word));

/**
 * The deliverable a checklist line names, if any: every telling word of its
 * type is in the line ("Flyer cover" answers "Event flyers").
 */
export const deliverableFor = (
  line: string,
  list: readonly KitDeliverable[] = []
): KitDeliverable | null => {
  const has = new Set(wordsOf(line));
  return (
    list.find((d) => {
      const want = wordsOf(d.label);
      return want.length > 0 && want.every((word) => has.has(word));
    }) ?? null
  );
};

/** The deliverables grouped by type, in the order the types first appear. */
export const byType = (
  list: readonly KitDeliverable[]
): [string, KitDeliverable[]][] => {
  const groups = new Map<string, KitDeliverable[]>();
  for (const d of list) {
    const group = groups.get(d.label) ?? [];
    group.push(d);
    groups.set(d.label, group);
  }
  return [...groups.entries()];
};

const STATIONERY =
  /\bbusiness ?cards?\b|\bletter ?heads?\b|\benvelopes?\b|\bstationery\b|^cards?(?:\b|[ :/(-])/i;
const LETTERHEAD = /letter\s*head/i;
const ENVELOPE = /\benvelopes?\b/i;
const SLIDE = /\b(?:presentation|slides?)\b/i;

/** A business card, letterhead or envelope: the client area shows it with the rest of the stationery, not with the flyers. */
export const isStationeryDeliverable = (d: Pick<KitDeliverable, "label">) =>
  STATIONERY.test(d.label);

/** The stationery a label names: an envelope, a letterhead, else a card. */
export const stationeryKindOf = (
  label: string
): "card" | "envelope" | "letterhead" => {
  if (ENVELOPE.test(label)) {
    return "envelope";
  }
  return LETTERHEAD.test(label) ? "letterhead" : "card";
};

/** A design made on the canvas that sits with the stationery. */
export const isStationeryDeckKind = (kind: string): boolean =>
  kind === "card" || kind === "letterhead" || kind === "envelope";

/** A presentation slide belongs with decks, not the general deliverables. */
export const isSlideDeliverable = (d: Pick<KitDeliverable, "label">) =>
  SLIDE.test(d.label);
