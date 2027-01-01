import type { BrandKitDoc } from "./brandKit.ts";
import type { DeckKind, StationeryKind } from "./clientBrand.ts";
import { shownPosts } from "./guideSocialPosts.ts";

/**
 * What answers a checklist line: a part of the brand kit, a frame on a board,
 * or a tick by hand.
 *
 * Without one, a line read as missing until somebody ticked it, even when the
 * kit plainly had the logo or the palette it named. A line now answers to the
 * kit part its words name ("Logo suite" to the logos), and can be linked by
 * hand to a kit part or to the frame where the work was made.
 */
export const KIT_PARTS = {
  // The brand's deliverables: designs listed on the brand (its decks) and the
  // cards and letterheads saved for it. Social posts are the kit's own.
  cards: "Business cards",
  componentStyles: "Components",
  film: "Brand film",
  guidelinePages: "Guideline pages",
  icons: "Icon set",
  letterheads: "Letterheads",
  library: "Image library",
  logos: "Logos",
  motion: "Motion",
  palette: "Color palette",
  slides: "Slide decks",
  socialPosts: "Social posts",
  sounds: "Music",
  stationery: "Stationery",
  typefaces: "Typefaces",
  typeScale: "Type scale",
  voice: "Voice",
  websites: "Websites",
} as const;

export type KitPart = keyof typeof KIT_PARTS;

/** The parts that are the brand's deliverables, not settings in its kit. */
export const DELIVERABLE_PARTS: readonly KitPart[] = [
  "cards",
  "letterheads",
  "slides",
  "socialPosts",
  "stationery",
];

export const isDeliverablePart = (part: KitPart): boolean =>
  DELIVERABLE_PARTS.includes(part);

export type ChecklistSource =
  | { kind: "kit"; part: KitPart }
  | { boardId: string; itemId: string; kind: "frame"; label: string }
  | { kind: "manual" };

const MAX_LABEL = 120;
const MAX_ID = 80;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isKitPart = (value: unknown): value is KitPart =>
  typeof value === "string" && Object.hasOwn(KIT_PARTS, value);

/** A stored source, checked; anything else is no source. Never throws. */
export const cleanSource = (value: unknown): ChecklistSource | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }
  if (value.kind === "manual") {
    return { kind: "manual" };
  }
  if (value.kind === "kit" && isKitPart(value.part)) {
    return { kind: "kit", part: value.part };
  }
  if (
    value.kind === "frame" &&
    typeof value.boardId === "string" &&
    typeof value.itemId === "string" &&
    value.boardId &&
    value.itemId
  ) {
    return {
      boardId: value.boardId.slice(0, MAX_ID),
      itemId: value.itemId.slice(0, MAX_ID),
      kind: "frame",
      label:
        typeof value.label === "string"
          ? value.label.trim().slice(0, MAX_LABEL)
          : "",
    };
  }
  return undefined;
};

/**
 * The words that name each kit part, most specific first. "Brand guidelines"
 * is last so "Logo guidelines" still answers to the logos.
 */
const GUESSES: [KitPart, RegExp][] = [
  ["socialPosts", /\bsocial\b/i],
  ["cards", /business ?cards?|\bcards?\b/i],
  ["letterheads", /letterhead/i],
  ["stationery", /stationery/i],
  ["slides", /\bdecks?\b|slides|presentation|keynote|powerpoint/i],
  ["logos", /\blogo|logomark|wordmark|monogram|brand ?mark/i],
  ["palette", /\bcolou?rs?\b|palette/i],
  ["typefaces", /typeface|typograph|\bfonts?\b/i],
  ["icons", /\bicons?\b|iconography/i],
  ["film", /\bfilm\b|brand video|sizzle/i],
  ["motion", /\bmotion\b|animat/i],
  ["voice", /\bvoice\b|tone of|messaging|tagline/i],
  ["componentStyles", /component|ui kit|design system/i],
  ["library", /photograph|imagery|image library|photo library/i],
  ["sounds", /\bmusic\b|\bsound\b|audio/i],
  ["websites", /website|web ?site|landing page/i],
  ["guidelinePages", /guideline|brand guide|style guide|brand ?book/i],
];

/** The kit part a line's words name, or null when they name none. */
export const guessKitPart = (label: string): KitPart | null =>
  GUESSES.find(([, words]) => words.test(label))?.[0] ?? null;

/** The brand's deliverables, as the checklist reads them. */
export interface BrandDeliverables {
  /** The designs listed on the brand: slide decks, cards, letterheads. */
  decks: readonly { kind: DeckKind }[];
  /** The cards and letterheads saved for the brand. */
  stationery: readonly { kind: StationeryKind }[];
}

/**
 * The parts this brand has something in: its kit, and its deliverables when
 * they are known. Without them, no deliverable line is present by itself.
 */
export const kitPartsOf = (
  doc: BrandKitDoc,
  deliverables?: BrandDeliverables
): Set<KitPart> => {
  const kinds = new Set<string>([
    ...(deliverables?.decks ?? []).map((deck) => deck.kind),
    ...(deliverables?.stationery ?? []).map((one) => one.kind),
  ]);
  const has: Record<KitPart, boolean> = {
    cards: kinds.has("card"),
    componentStyles: doc.componentStyles.length > 0,
    film: Boolean(doc.film?.url),
    guidelinePages: doc.guidelinePages.length > 0,
    icons: (doc.icons?.icons.length ?? 0) > 0,
    letterheads: kinds.has("letterhead"),
    library: Boolean(doc.libraryCollectionId),
    logos: doc.logos.length > 0,
    motion: doc.motion.length > 0,
    palette: doc.palette.length > 0,
    slides: kinds.has("slides"),
    socialPosts: shownPosts(doc.socialPosts).length > 0,
    sounds: (doc.sounds?.length ?? 0) > 0,
    stationery: kinds.has("card") || kinds.has("letterhead"),
    typefaces: doc.typefaces.length > 0,
    typeScale: Boolean(doc.typeScale),
    voice: doc.voice.trim().length > 0,
    websites: doc.websites.length > 0,
  };
  return new Set((Object.keys(has) as KitPart[]).filter((part) => has[part]));
};
