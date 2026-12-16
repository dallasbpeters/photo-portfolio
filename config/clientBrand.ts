/**
 * A brand shared with its clients (api/_lib/clientBrands.ts): what the client
 * area at /shared shows, and the rules both sides keep.
 */

/** A client a brand is shared with, as the admin sees them. */
export interface BrandClient {
  email: string;
  userId: string;
}

/** A slide deck: a board whose frames are the slides. */
export interface BrandDeck {
  boardId: string;
  id: string;
  name: string;
}

/** What the admin sets up for a brand's clients. */
export interface BrandSharing {
  clients: BrandClient[];
  decks: BrandDeck[];
}

/** What is open to the signed-in client, to choose the sections shown. */
export interface ClientHome {
  brands: { decks: { id: string; name: string }[]; id: string; name: string }[];
  recipes: number;
}

/** One of the brand's files, as the client sees it. */
export interface BrandFile {
  kind: "image" | "video";
  title: string | null;
  url: string;
}

export const STATIONERY_KINDS = ["card", "letterhead"] as const;
export type StationeryKind = (typeof STATIONERY_KINDS)[number];

/** The drawn sides of each kind, by layout id (printLayouts.ts). */
export const STATIONERY_SIDES: Record<StationeryKind, readonly string[]> = {
  card: ["business-card", "business-card-back"],
  letterhead: ["letterhead"],
};

export type SideValues = Record<string, boolean | number | string>;

/** A business card or a letterhead someone filled in. */
export interface Stationery {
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
const MAX_SIDE_KEYS = 60;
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
      side[key] = value.slice(0, MAX_SIDE_TEXT);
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
