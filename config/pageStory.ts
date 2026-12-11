import { type ConceptSlot, cleanSlot } from "./conceptSlots.js";
import type { WordStyle } from "./conceptWords.js";
import { NARROW_BREAKPOINTS, type NarrowBreakpoint } from "./pageRoute.js";
import { cleanElement } from "./reviewConcept.js";
import { cleanSectionFont, type SectionFont } from "./sectionFont.js";
import { sectionHref } from "./sectionHref.js";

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

export type StoryEdge = "start" | "center" | "end";

/** The fonts a chapter can set for itself, each over the Story's own. */
export const CHAPTER_FONTS = [
  "eyebrowFont",
  "headingFont",
  "bodyFont",
] as const;

export interface StoryChapter {
  /** Where the words sit across the chapter, and up and down in it. */
  align: StoryEdge;
  /** Across, on tablet and on phone, where it differs from desktop. */
  alignAt?: Partial<Record<NarrowBreakpoint, StoryEdge>>;
  body: string;
  /** This chapter's own fonts, over the Story's (StorySection.tsx). */
  bodyFont?: SectionFont;
  /** Body words set in Font 2 (conceptWords.ts), as everywhere else. */
  bodyWords?: WordStyle[];
  /** The short line over the heading, as on any section. */
  eyebrow?: string;
  eyebrowFont?: SectionFont;
  formation: StoryFormation;
  heading: string;
  headingFont?: SectionFont;
  /** Components drawn in place of the heading (a logo for the words). */
  headingSlot?: ConceptSlot;
  /** The chapter's height, in % of the screen's: how long it is scrolled. */
  height: number;
  /** The chapter's link, as on any section: where it goes, and its words. */
  href?: string;
  id: string;
  linkLabel?: string;
  slot?: ConceptSlot;
  valign: StoryEdge;
  /** Up and down, on tablet and on phone, where it differs from desktop. */
  valignAt?: Partial<Record<NarrowBreakpoint, StoryEdge>>;
  /** The words' width, in % of the page's. */
  width: number;
  /** The word the particles spell, for the Word shape (the heading if empty). */
  word: string;
}

export const CHAPTER_HEIGHT = { default: 100, max: 400, min: 40 } as const;
export const CHAPTER_WIDTH = { default: 50, max: 100, min: 20 } as const;
const EDGES: StoryEdge[] = ["start", "center", "end"];
const edge = (value: unknown, fallback: StoryEdge): StoryEdge =>
  EDGES.includes(value as StoryEdge) ? (value as StoryEdge) : fallback;
const within = (
  value: unknown,
  range: { default: number; max: number; min: number }
) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.round(Math.min(range.max, Math.max(range.min, value)))
    : range.default;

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
export const STORY_COUNT = { default: 9000, max: 20_000, min: 300 } as const;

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

/** A chapter's tablet and phone settings, each kept only when well formed. */
const edgesAt = <K extends "alignAt" | "valignAt">(key: K, value: unknown) => {
  const raw =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const out: Partial<Record<NarrowBreakpoint, StoryEdge>> = {};
  for (const bp of NARROW_BREAKPOINTS) {
    if (EDGES.includes(raw[bp] as StoryEdge)) {
      out[bp] = raw[bp] as StoryEdge;
    }
  }
  return Object.keys(out).length
    ? ({ [key]: out } as Record<K, typeof out>)
    : {};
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
  // Cleaned as any text's word styles are: each word's look kept if sound.
  const bodyWords = cleanElement({
    kind: "text",
    text: "",
    wordStyles: item.bodyWords,
  }).wordStyles;
  const slot =
    item.slot && typeof item.slot === "object"
      ? cleanSlot(item.slot, -1, cleanElement)
      : undefined;
  const headingSlot =
    item.headingSlot && typeof item.headingSlot === "object"
      ? cleanSlot(item.headingSlot, -1, cleanElement)
      : undefined;
  const eyebrow = text(item.eyebrow, 160);
  const href = sectionHref(text(item.href, 2000));
  const linkLabel = text(item.linkLabel, 160);
  const fonts = Object.fromEntries(
    CHAPTER_FONTS.flatMap((key) => {
      const font = cleanSectionFont(item[key]);
      return font ? [[key, font]] : [];
    })
  );
  return {
    ...fonts,
    body: text(item.body, 4000),
    ...(eyebrow ? { eyebrow } : {}),
    ...(href ? { href } : {}),
    ...(linkLabel ? { linkLabel } : {}),
    ...(bodyWords?.length ? { bodyWords } : {}),
    formation,
    heading: text(item.heading, 300),
    ...(headingSlot?.elements.length ? { headingSlot } : {}),
    id,
    ...(slot && slot.elements.length > 0 ? { slot } : {}),
    align: edge(item.align, "start"),
    ...edgesAt("alignAt", item.alignAt),
    height: within(item.height, CHAPTER_HEIGHT),
    valign: edge(item.valign, "end"),
    ...edgesAt("valignAt", item.valignAt),
    width: within(item.width, CHAPTER_WIDTH),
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

/** A new chapter's place: a screen tall, its words bottom left, half wide. */
export const CHAPTER_LOOK = {
  align: "start",
  height: CHAPTER_HEIGHT.default,
  valign: "end",
  width: CHAPTER_WIDTH.default,
} as const;

/** A new Story: four chapters, from scattered to one word. */
export const defaultStory = (word = "Story"): StoryData => ({
  chapters: [
    {
      body: "Every source, every note, every result, scattered.",
      formation: "scatter",
      heading: "It starts in pieces",
      id: "chapter-1",
      word: "",
      ...CHAPTER_LOOK,
    },
    {
      body: "Pull them into threads you can follow.",
      formation: "threads",
      heading: "Find the threads",
      id: "chapter-2",
      word: "",
      ...CHAPTER_LOOK,
    },
    {
      body: "Tie them together.",
      formation: "knot",
      heading: "Tie them together",
      id: "chapter-3",
      word: "",
      ...CHAPTER_LOOK,
    },
    {
      body: "One answer.",
      formation: "word",
      heading: "Get one answer",
      id: "chapter-4",
      word,
      ...CHAPTER_LOOK,
    },
  ],
  colors: [],
  count: STORY_COUNT.default,
  logo: "",
});
