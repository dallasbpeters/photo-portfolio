import {
  type ChecklistSource,
  cleanSource,
  guessKitPart,
  type KitPart,
} from "./checklistSources.ts";
import { GUIDE_PLATFORMS, type GuidePlatform } from "./guideSocialPosts.ts";
import { deliverableFor, type KitDeliverable } from "./kitDeliverables.ts";

/**
 * A proposal's checklist: what was promised, line by line, and whether each
 * line is there yet.
 *
 * The lines come from the proposal itself (the option the client took, or the
 * one it leads with), so the list cannot drift from what was sold. What is
 * kept is only the state: which lines are ticked, and which post types a line
 * such as "Social media assets" stands for.
 *
 * A line with post types is never ticked by hand. It is present when every
 * one of its post types has a post in the brand's guide, which is the same
 * fact the canvas writes when a frame is given a platform preview. One fact,
 * read in both places.
 */
export interface ChecklistItem {
  /** Ticked by hand. Ignored while the line has post types. */
  done: boolean;
  id: string;
  /** The line as the proposal words it, or one added by hand. */
  label: string;
  /** The post types this line is made of, if it is social work. */
  postTypes: GuidePlatform[];
  /**
   * What answers the line, when it has been linked by hand: a kit part, a
   * frame, or a tick (checklistSources.ts). Absent, the line answers to the
   * kit part its words name, if any.
   */
  source?: ChecklistSource;
}

const MAX_ITEMS = 60;
const MAX_LABEL = 400;
const MAX_ID = 40;
const ID_CHARS = /[^a-zA-Z0-9_-]/g;
const SPACES = /\s+/g;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isPlatform = (value: unknown): value is GuidePlatform =>
  typeof value === "string" && Object.hasOwn(GUIDE_PLATFORMS, value);

/** Two lines are the same line when they read the same, case and space aside. */
const lineKey = (label: string): string =>
  label.trim().replace(SPACES, " ").toLowerCase();

/** Any input in, a well-formed checklist out. Never throws. */
export const cleanChecklist = (value: unknown): ChecklistItem[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  const items: ChecklistItem[] = [];
  const seen = new Set<string>();
  for (const [index, raw] of value.entries()) {
    if (!isRecord(raw) || typeof raw.label !== "string") {
      continue;
    }
    const label = raw.label.trim().slice(0, MAX_LABEL);
    const key = lineKey(label);
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    const id =
      typeof raw.id === "string"
        ? raw.id.replace(ID_CHARS, "").slice(0, MAX_ID)
        : "";
    const source = cleanSource(raw.source);
    items.push({
      done: raw.done === true,
      id: id || `check-${index}`,
      label,
      postTypes: [
        ...new Set(
          (Array.isArray(raw.postTypes) ? raw.postTypes : []).filter(isPlatform)
        ),
      ],
      ...(source ? { source } : {}),
    });
    if (items.length >= MAX_ITEMS) {
      break;
    }
  }
  return items;
};

/** The parts of a proposal the checklist reads. */
interface Scope {
  checklist?: ChecklistItem[];
  packages: { id: string; includes: string[]; recommended: boolean }[];
}

/**
 * The lines the proposal promises: the option the client accepted, else the
 * one marked recommended, else the first.
 */
export const promisedLines = (
  doc: Scope,
  acceptedOption?: string | null
): string[] => {
  const chosen =
    doc.packages.find((p) => p.id === acceptedOption) ??
    doc.packages.find((p) => p.recommended) ??
    doc.packages[0];
  return (chosen?.includes ?? []).map((line) => line.trim()).filter(Boolean);
};

/** A line on the checklist, with where it came from. */
export interface AlignedItem extends ChecklistItem {
  /** False for a line added by hand, which the proposal does not name. */
  fromProposal: boolean;
}

/**
 * The checklist in the proposal's order: every promised line, with its saved
 * state if it has one, then the lines added by hand.
 */
export const alignChecklist = (
  doc: Scope,
  acceptedOption?: string | null
): AlignedItem[] => {
  const saved = new Map(
    (doc.checklist ?? []).map((item) => [lineKey(item.label), item])
  );
  const aligned: AlignedItem[] = [];
  const used = new Set<string>();
  for (const [index, label] of promisedLines(doc, acceptedOption).entries()) {
    const key = lineKey(label);
    if (used.has(key)) {
      continue;
    }
    used.add(key);
    const kept = saved.get(key);
    aligned.push({
      done: kept?.done ?? false,
      fromProposal: true,
      id: kept?.id ?? `line-${index}`,
      label,
      postTypes: kept?.postTypes ?? [],
      ...(kept?.source ? { source: kept.source } : {}),
    });
  }
  for (const item of doc.checklist ?? []) {
    if (!used.has(lineKey(item.label))) {
      aligned.push({ ...item, fromProposal: false });
    }
  }
  return aligned;
};

/** What is stored for a set of aligned lines: the state, without the origin. */
export const toChecklist = (items: AlignedItem[]): ChecklistItem[] =>
  items.map(({ done, id, label, postTypes, source }) => ({
    done,
    id,
    label,
    postTypes,
    ...(source ? { source } : {}),
  }));

export interface PostTypeStatus {
  label: string;
  platform: GuidePlatform;
  present: boolean;
}

/** What decided whether a line is present. */
export type LineAnswer =
  | { kind: "posts" }
  | { guessed: boolean; kind: "kit"; part: KitPart }
  | { kind: "frame"; label: string }
  | { kind: "hand" };

export interface ItemStatus {
  /** What the line answers to, so the list can say why it is ticked. */
  answer: LineAnswer;
  item: AlignedItem;
  postTypes: PostTypeStatus[];
  /** Its post types all made, its kit part filled, its frame linked, or ticked. */
  present: boolean;
}

/** What the brand and the board have, for lines that answer to them. */
export interface ChecklistFacts {
  /** The frames on the board in view, to notice a linked frame removed. */
  board?: { id: string; itemIds: ReadonlySet<string> };
  /** The deliverables added to the kit from boards (kitDeliverables.ts). */
  deliverables?: readonly KitDeliverable[];
  /** The kit parts the brand has something in (kitPartsOf). */
  parts?: ReadonlySet<KitPart>;
}

/** Whether a line with no post types is present, and why. */
const answerFor = (
  item: AlignedItem,
  facts: ChecklistFacts
): { answer: LineAnswer; present: boolean } => {
  const { source } = item;
  if (source?.kind === "frame") {
    const gone =
      facts.board?.id === source.boardId &&
      !facts.board.itemIds.has(source.itemId);
    return { answer: { kind: "frame", label: source.label }, present: !gone };
  }
  if (source?.kind === "kit") {
    return {
      answer: { guessed: false, kind: "kit", part: source.part },
      present: facts.parts?.has(source.part) ?? false,
    };
  }
  // A deliverable of the type the line names, added from a board.
  const made =
    source?.kind === "manual"
      ? null
      : deliverableFor(item.label, facts.deliverables);
  if (made) {
    return { answer: { kind: "frame", label: made.label }, present: true };
  }
  const guess = source?.kind === "manual" ? null : guessKitPart(item.label);
  if (guess && facts.parts) {
    return {
      answer: { guessed: true, kind: "kit", part: guess },
      present: facts.parts.has(guess) || item.done,
    };
  }
  return { answer: { kind: "hand" }, present: item.done };
};

export interface ChecklistStatus {
  items: ItemStatus[];
  /** Lines not there yet. */
  missing: number;
  /** Post types owed and not made, across every line, each counted once. */
  missingPostTypes: GuidePlatform[];
}

/**
 * Each line as present or missing.
 *
 * `posted` is the platforms the brand has a post for (its guide's social
 * posts): a post type is present when it is in there.
 */
export const checklistStatus = (
  items: AlignedItem[],
  posted: Iterable<GuidePlatform>,
  facts: ChecklistFacts = {}
): ChecklistStatus => {
  const made = new Set(posted);
  const owed = new Set<GuidePlatform>();
  const statuses = items.map((item): ItemStatus => {
    const postTypes = item.postTypes.map((platform) => ({
      label: GUIDE_PLATFORMS[platform],
      platform,
      present: made.has(platform),
    }));
    for (const type of postTypes) {
      if (!type.present) {
        owed.add(type.platform);
      }
    }
    if (postTypes.length > 0) {
      return {
        answer: { kind: "posts" },
        item,
        postTypes,
        present: postTypes.every((t) => t.present),
      };
    }
    return { item, postTypes, ...answerFor(item, facts) };
  });
  return {
    items: statuses,
    missing: statuses.filter((s) => !s.present).length,
    missingPostTypes: [...owed],
  };
};
