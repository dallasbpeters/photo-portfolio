/**
 * A brand shared with its clients (api/_lib/clientBrands.ts): what the client
 * area at /shared shows, and the rules both sides keep.
 */

import type { AssetStatus } from "./assetLibrary.ts";
import type { DeckText } from "./deckTexts.ts";

/** A client a brand is shared with, as the admin sees them. */
export interface BrandClient {
  email: string;
  /** A list of picture tools of their own, by id. Null: the brand's list. */
  tools: string[] | null;
  userId: string;
}

const TOOL_ID = /^[a-z0-9-]{1,40}$/;
const MAX_TOOLS = 80;

/** A client's picture tools as kept: null for all, else well-formed ids. */
export const cleanTools = (raw: unknown): string[] | null =>
  Array.isArray(raw)
    ? [
        ...new Set(
          raw.filter(
            (id): id is string => typeof id === "string" && TOOL_ID.test(id)
          )
        ),
      ].slice(0, MAX_TOOLS)
    : null;

/** The tools open to a client: their own list, else the brand's, else all. */
export const toolsFor = (own: unknown, brand: unknown): string[] | null =>
  cleanTools(own) ?? cleanTools(brand);

/** What a board designs for a brand: its frames are the slides or the sides. */
export const DECK_KINDS = [
  "slides",
  "card",
  "letterhead",
  "envelope",
  "deliverable",
] as const;
export type DeckKind = (typeof DECK_KINDS)[number];

export const deckKindOf = (value: unknown): DeckKind =>
  DECK_KINDS.find((kind) => kind === value) ?? "slides";

/** A design on the canvas: a board whose frames are the slides or the sides. */
export interface BrandDeck {
  boardId: string;
  /** The one canvas frame this design belongs to, when it is not a whole deck. */
  frameId?: string | null;
  id: string;
  kind: DeckKind;
  name: string;
  pairedDeckId?: string | null;
}

/** A design as the client area lists it. Only the studio is told its board. */
export interface ClientDeck {
  boardId?: string;
  frameId?: string | null;
  id: string;
  kind: DeckKind;
  name: string;
  pairedDeckId?: string | null;
}

/** One client's words in a design: all of theirs that is kept. */
export interface DeckCopy {
  deckId: string;
  id: string;
  name: string;
  /** Its own text elements (config/deckTexts.ts); null: none yet. */
  texts?: DeckText[] | null;
  updatedAt: string;
  /** By text layer. A layer not listed keeps the design's words. */
  words: Record<string, string>;
}

const MAX_COPY_FIELDS = 400;
const MAX_COPY_TEXT = 4000;
const NUL = /\0/g;
const LAYER_ID = /^[\w-]{1,64}$/;

/** A copy's words, for the layers a client may change (`open`). */
export const cleanWords = (
  raw: unknown,
  open?: ReadonlySet<string>
): Record<string, string> => {
  const words: Record<string, string> = {};
  for (const [id, value] of Object.entries(raw ?? {}).slice(
    0,
    MAX_COPY_FIELDS
  )) {
    const allowed = LAYER_ID.test(id) && (!open || open.has(id));
    if (allowed && typeof value === "string") {
      words[id] = value.replace(NUL, "").slice(0, MAX_COPY_TEXT);
    }
  }
  return words;
};

/** What the admin sets up for a brand's clients. */
export interface BrandSharing {
  clients: BrandClient[];
  decks: BrandDeck[];
  /** The picture tools the brand's clients may use. Null: all of them. */
  tools: string[] | null;
}

/** What is open to the signed-in client, to choose the sections shown. */
export interface ClientHome {
  brands: {
    decks: ClientDeck[];
    id: string;
    name: string;
    /** The brand this one is a sub-brand of, when it is one. */
    parentId?: string | null;
    /** The picture tools open to them here. Null or absent: all. */
    tools?: string[] | null;
  }[];
  recipes: number;
}

/** A row of the brands open to someone, before they are put in order. */
export interface ShownBrand {
  id: string;
  /** The brand the share is of: this one, or the one it is a sub-brand of. */
  memberOf: string | null;
  name: string;
  parentId: string | null;
  tools: unknown;
}

/**
 * Each brand once, a brand before its sub-brands. A sub-brand is open through
 * its parent's share; one shared on its own too keeps its own row.
 */
export const brandsInOrder = <B extends ShownBrand>(
  rows: readonly B[]
): B[] => {
  const byId = new Map<string, B>();
  for (const row of rows) {
    const had = byId.get(row.id);
    if (!had || row.memberOf === row.id) {
      byId.set(row.id, row);
    }
  }
  const key = (brand: B) => {
    const parent = brand.parentId ? byId.get(brand.parentId) : undefined;
    return parent
      ? [parent.name, parent.id, brand.name]
      : [brand.name, brand.id, ""];
  };
  return [...byId.values()].sort((a, b) => {
    const [x, y] = [key(a), key(b)];
    const at = x.findIndex((part, i) => part !== y[i]);
    return at < 0 ? 0 : x[at].localeCompare(y[at]);
  });
};

/**
 * A brand with the brands around it: the brand it is a sub-brand of, and every
 * sub-brand of that one. Asked for by any of them, the answer is the same, so
 * moving from one to the next never loses the others.
 */
export const familyOf = <B extends { id: string; parentId?: string | null }>(
  all: readonly B[],
  id: string
): B[] => {
  const asked = all.find((brand) => brand.id === id);
  if (!asked) {
    return [];
  }
  const top = asked.parentId ?? asked.id;
  return all.filter((brand) => brand.id === top || brand.parentId === top);
};

/** A brand's name in a list: a sub-brand says whose it is. */
export const brandLabel = (
  brand: { name: string; parentId?: string | null },
  all: readonly { id: string; name: string }[]
): string => {
  const parent = all.find((one) => one.id === brand.parentId);
  return parent ? `${parent.name} · ${brand.name}` : brand.name;
};

/** A social pack of the brand's, as the client area lists it. */
export interface ClientPack {
  count: number;
  createdAt: string;
  title: string;
  token: string;
  zipUrl: string | null;
}

/** One of the brand's files, as the client sees it. */
export interface BrandFile {
  height: number | null;
  kind: "image" | "video";
  /** Comment threads still open on it. */
  openComments: number;
  /** Its column on the approval board. */
  status: AssetStatus;
  title: string | null;
  url: string;
  width: number | null;
}

export const STATIONERY_KINDS = ["card", "letterhead"] as const;
export type StationeryKind = (typeof STATIONERY_KINDS)[number];

/** The drawn sides of each kind, by layout id (printLayouts.ts). */
export const STATIONERY_SIDES: Record<StationeryKind, readonly string[]> = {
  card: ["business-card", "business-card-back"],
  letterhead: ["letterhead"],
};

export type SideValues = Record<string, boolean | number | string>;

/**
 * A business card or a letterhead: the studio's own design, or a copy of one
 * that a client filled in with their words.
 */
export interface Stationery {
  /** Made by the studio: a client makes copies of it, and never changes it. */
  design: boolean;
  id: string;
  kind: StationeryKind;
  name: string;
  sides: Record<string, SideValues>;
  updatedAt: string;
}

export const MAX_STATIONERY_NAME = 80;
export const MAX_DECK_NAME = 120;
/** Longest one setting may be: a letter's whole text. */
export const MAX_SIDE_TEXT = 3000;
/** A Studio background is kept with every setting it was picked with. */
const MAX_BACKGROUND = 40_000;
const BACKGROUND_KEY = "cardBg";
/** Room for every setting a side can have, the per-section ones included. */
const MAX_SIDE_KEYS = 240;
const KEY = /^[a-zA-Z][a-zA-Z0-9]{0,39}$/;

export const isStationeryKind = (value: unknown): value is StationeryKind =>
  STATIONERY_KINDS.some((kind) => kind === value);

const cleanSide = (raw: unknown): SideValues => {
  const side: SideValues = {};
  for (const [key, value] of Object.entries(raw ?? {}).slice(
    0,
    MAX_SIDE_KEYS
  )) {
    if (!KEY.test(key)) {
      continue;
    }
    if (typeof value === "string") {
      const most = key === BACKGROUND_KEY ? MAX_BACKGROUND : MAX_SIDE_TEXT;
      side[key] = value.slice(0, most);
    } else if (typeof value === "boolean" || Number.isFinite(value)) {
      side[key] = value;
    }
  }
  return side;
};

/** The sides a kind has, each with plain settings only. */
export const cleanSides = (
  kind: StationeryKind,
  raw: unknown
): Record<string, SideValues> => {
  const given = (raw ?? {}) as Record<string, unknown>;
  return Object.fromEntries(
    STATIONERY_SIDES[kind].map((id) => [id, cleanSide(given[id])])
  );
};

/** A piece no one has designed: the layouts' own look, a wide logo kept wide. */
export const blankSides = (kind: StationeryKind): Record<string, SideValues> =>
  Object.fromEntries(
    STATIONERY_SIDES[kind].map((id) => [id, { logoNatural: true }])
  );

/**
 * The words on a card or letterhead. All a client may change: how it looks
 * is the studio's (api/_lib/clientBrands.ts keeps to it).
 */
export const CONTENT_KEYS = [
  "headline",
  "kicker",
  "handle",
  "body",
  "person",
  "role",
  "email",
  "phone",
  "address",
] as const;

/** A design with someone's own words in it, and nothing else of theirs. */
export const withContent = (
  kind: StationeryKind,
  design: unknown,
  given: unknown
): Record<string, SideValues> => {
  const base = cleanSides(kind, design);
  const words = cleanSides(kind, given);
  return Object.fromEntries(
    Object.entries(base).map(([id, side]) => {
      const own = words[id] ?? {};
      const typed = CONTENT_KEYS.filter(
        (key) => typeof own[key] === "string"
      ).map((key) => [key, own[key]]);
      return [id, { ...side, ...Object.fromEntries(typed) }];
    })
  );
};

/**
 * The slide decks, one per canvas with all its slides. A slide shared on
 * its own ("Presentation slide", one frame) is part of its canvas's deck,
 * never a deck of its own. The whole-canvas deck wins; else the first one,
 * opened as the whole canvas.
 */
export const slideDecksOf = <
  T extends {
    boardId?: string;
    frameId?: string | null;
    id: string;
    kind: string;
  },
>(
  decks: readonly T[]
): T[] => {
  const byBoard = new Map<string, T>();
  for (const deck of decks) {
    if (deck.kind !== "slides") {
      continue;
    }
    const key = deck.boardId ?? deck.id;
    const known = byBoard.get(key);
    if (!known || (known.frameId && !deck.frameId)) {
      byBoard.set(key, deck);
    }
  }
  return [...byBoard.values()].map((deck) => ({ ...deck, frameId: null }));
};
