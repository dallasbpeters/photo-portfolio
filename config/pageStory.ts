import { type ConceptSlot, cleanSlot } from "./conceptSlots.js";
import { cleanElement } from "./reviewConcept.js";

/**
 * A Story section: a pinned field of particles that the reader moves through
 * by scrolling. Each chapter is a screen of words (and a slot) over the field,
 * and sets the shape the particles gather into while it is read.
 */

export const STORY_FORMATIONS = [
  "scatter",
  "threads",
  "stream",
  "knot",
  "word",
  "logo",
] as const;
export type StoryFormation = (typeof STORY_FORMATIONS)[number];

export const FORMATION_LABELS: Record<StoryFormation, string> = {
  knot: "Knot",
  logo: "Logo",
  scatter: "Scatter",
  stream: "Stream",
  threads: "Threads",
  word: "Word",
};

export interface StoryChapter {
  body: string;
  formation: StoryFormation;
  heading: string;
  id: string;
  slot?: ConceptSlot;
  /** The word the particles spell, for the Word shape (the heading if empty). */
  word: string;
}

export interface StoryData {
  chapters: StoryChapter[];
  /** Up to four colors, mixed through the particles. */
  colors: string[];
  /** Particles on a desktop screen; a phone draws about a third. */
  count: number;
  /** The picture the Logo shape is drawn from. */
  logo: string;
}

export const MAX_CHAPTERS = 8;
export const MAX_STORY_COLORS = 4;
export const STORY_COUNT = { default: 3000, max: 8000, min: 300 } as const;

const ID = /^[\w-]{1,80}$/;
/** A plain color a canvas can paint: hex, rgb(), hsl(), oklch() or a name. */
const COLOR =
  /^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|oklch|oklab)\([^;{}<>]{1,60}\)|[a-z]{3,20})$/i;

const text = (value: unknown, limit: number) =>
  typeof value === "string" ? value.slice(0, limit) : "";

const imageUrl = (value: unknown) => {
  if (typeof value !== "string" || value === "") {
    return "";
  }
  if (value.startsWith("/") && !value.startsWith("//")) {
    return value.slice(0, 2000);
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href.slice(0, 2000) : "";
  } catch {
    return "";
  }
};

const cleanChapter = (raw: unknown, index: number): StoryChapter | null => {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const item = raw as Record<string, unknown>;
  const formation = STORY_FORMATIONS.includes(item.formation as StoryFormation)
    ? (item.formation as StoryFormation)
    : "scatter";
  const id =
    typeof item.id === "string" && ID.test(item.id)
      ? item.id
      : `chapter-${index + 1}`;
  const slot =
    item.slot && typeof item.slot === "object"
      ? cleanSlot(item.slot, -1, cleanElement)
      : undefined;
  return {
    body: text(item.body, 4000),
    formation,
    heading: text(item.heading, 300),
    id,
    ...(slot && slot.elements.length > 0 ? { slot } : {}),
    word: text(item.word, 24),
  };
};

export function cleanStory(value: unknown): StoryData {
  const raw =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const ids = new Set<string>();
  const chapters = (Array.isArray(raw.chapters) ? raw.chapters : [])
    .slice(0, MAX_CHAPTERS)
    .map(cleanChapter)
    .filter((c): c is StoryChapter => c !== null)
    .map((c, i) => {
      const id = ids.has(c.id) ? `chapter-${i + 1}-${ids.size}` : c.id;
      ids.add(id);
      return { ...c, id };
    });
  const count =
    typeof raw.count === "number" && Number.isFinite(raw.count)
      ? Math.round(
          Math.min(STORY_COUNT.max, Math.max(STORY_COUNT.min, raw.count))
        )
      : STORY_COUNT.default;
  const colors = (Array.isArray(raw.colors) ? raw.colors : [])
    .filter((c): c is string => typeof c === "string" && COLOR.test(c.trim()))
    .map((c) => c.trim())
    .slice(0, MAX_STORY_COLORS);
  return {
    chapters: chapters.length > 0 ? chapters : defaultStory().chapters,
    colors,
    count,
    logo: imageUrl(raw.logo),
  };
}

/** A new Story: four chapters, from scattered to one word. */
export const defaultStory = (word = "Story"): StoryData => ({
  chapters: [
    {
      body: "Every source, every note, every result, scattered.",
      formation: "scatter",
      heading: "It starts in pieces",
      id: "chapter-1",
      word: "",
    },
    {
      body: "Pull them into threads you can follow.",
      formation: "threads",
      heading: "Find the threads",
      id: "chapter-2",
      word: "",
    },
    {
      body: "Tie them together.",
      formation: "knot",
      heading: "Tie them together",
      id: "chapter-3",
      word: "",
    },
    {
      body: "One answer.",
      formation: "word",
      heading: "Get one answer",
      id: "chapter-4",
      word,
    },
  ],
  colors: [],
  count: STORY_COUNT.default,
  logo: "",
});
