import { isPackFileUrl } from "./socialPack.js";
import { SOCIAL_SIZES } from "./socialSizes.js";

/**
 * Posting a design to the owner's own social accounts, through Zernio
 * (api/_lib/socialPosts.ts). Shared by the dialog that posts and the API
 * that sends, so both agree on which networks there are, which size each
 * one gets, and what a post is.
 *
 * Zernio holds the network logins: the owner connects each account once on
 * Zernio's site, and this app sends with one API key (ZERNIO_API_KEY). It
 * also keeps the schedule, so a scheduled post needs no timer here.
 */

/** A network as Zernio names it, the size group it posts, and its size. */
export interface SocialNetwork {
  /** The longest caption the network takes. */
  captionMax: number;
  /** The size it gets unless another is picked: its best-read feed shape. */
  defaultSize: string;
  /** The group in SOCIAL_SIZES its sizes are listed under. */
  group: string;
  id: string;
  label: string;
}

/**
 * Networks that take a still picture in the feed. TikTok, YouTube and
 * Snapchat are left out: their sizes here are for video and stories, and
 * Zernio can't post to Snapchat.
 */
export const SOCIAL_NETWORKS: SocialNetwork[] = [
  {
    captionMax: 2200,
    defaultSize: "ig-portrait",
    group: "Instagram",
    id: "instagram",
    label: "Instagram",
  },
  {
    captionMax: 63_206,
    defaultSize: "fb-portrait",
    group: "Facebook",
    id: "facebook",
    label: "Facebook",
  },
  {
    captionMax: 3000,
    defaultSize: "li-portrait",
    group: "LinkedIn",
    id: "linkedin",
    label: "LinkedIn",
  },
  {
    captionMax: 280,
    defaultSize: "x-post",
    group: "X",
    id: "twitter",
    label: "X",
  },
  {
    captionMax: 500,
    defaultSize: "threads-portrait",
    group: "Threads",
    id: "threads",
    label: "Threads",
  },
  {
    captionMax: 300,
    defaultSize: "bsky-link",
    group: "Bluesky",
    id: "bluesky",
    label: "Bluesky",
  },
  {
    captionMax: 500,
    defaultSize: "pin",
    group: "Pinterest",
    id: "pinterest",
    label: "Pinterest",
  },
  {
    captionMax: 1500,
    defaultSize: "gbp-post",
    group: "Google Business",
    id: "googlebusiness",
    label: "Google Business",
  },
];

export const networkOf = (id: unknown): SocialNetwork | undefined =>
  SOCIAL_NETWORKS.find((n) => n.id === id);

/** The sizes a network can post: its group's, from SOCIAL_SIZES. */
export const sizesForNetwork = (network: SocialNetwork) =>
  SOCIAL_SIZES.filter((s) => s.group === network.group);

/** A linked account, as the dialog shows it. */
export interface SocialAccount {
  /** Zernio's id for the account: a network can have more than one. */
  id: string;
  name: string;
  network: string;
}

/** A Pinterest board a pin can go on. */
export interface PinBoard {
  id: string;
  name: string;
}

export interface SocialAccounts {
  accounts: SocialAccount[];
  /** False when ZERNIO_API_KEY is not set: nothing can be posted. */
  configured: boolean;
}

export type SocialPostStatus =
  | "error"
  | "pending"
  | "posted"
  | "scheduled"
  | "cancelled";

/** One picture sent to one network, as stored and listed. */
export interface SocialPost {
  accountId: string | null;
  caption: string;
  createdAt: string;
  error: string | null;
  id: string;
  imageUrl: string;
  network: string;
  postUrl: string | null;
  scheduledFor: string | null;
  sizeId: string;
  status: SocialPostStatus;
}

/** One picture for one account. */
export interface SocialPostItem {
  accountId: string;
  /** The board a pin goes on: Pinterest needs one. */
  boardId?: string;
  imageUrl: string;
  network: string;
  sizeId: string;
}

/** What the dialog sends: one picture per account, one caption, one time. */
export interface SocialPostRequest {
  caption: string;
  items: SocialPostItem[];
  /** ISO time to post at, or null for now. */
  scheduledFor: string | null;
}

/** The longest caption kept at all (Facebook's limit). */
const CAPTION_LIMIT = 63_206;
/** The most accounts one post goes to. */
const MAX_ITEMS = 20;
/** Zernio's ids: letters, digits, and nothing a path could be built from. */
const ID = /^[A-Za-z0-9_-]{1,64}$/;
/** How far ahead a post may be scheduled. */
const MAX_AHEAD_MS = 365 * 24 * 60 * 60 * 1000;

/** A time that is real and not more than a year ahead; null for now. */
const cleanTime = (v: unknown, now: number): string | null | "bad" => {
  if (v === null || v === undefined || v === "") {
    return null;
  }
  if (typeof v !== "string") {
    return "bad";
  }
  const at = Date.parse(v);
  if (Number.isNaN(at) || at > now + MAX_AHEAD_MS) {
    return "bad";
  }
  // A time already gone posts now.
  return at <= now ? null : new Date(at).toISOString();
};

export const isZernioId = (v: unknown): v is string =>
  typeof v === "string" && ID.test(v);

/**
 * One picture from the request: the item, null to skip it, or why the whole
 * request can't be sent.
 */
const cleanPostItem = (
  entry: unknown,
  caption: string,
  seen: Set<string>
): SocialPostRequest["items"][number] | { error: string } | null => {
  const item = (entry ?? {}) as Record<string, unknown>;
  const network = networkOf(item.network);
  const accountId = isZernioId(item.accountId) ? item.accountId : null;
  if (!(network && accountId) || seen.has(accountId)) {
    return null;
  }
  const sized = sizesForNetwork(network).some((s) => s.id === item.sizeId);
  if (!(sized && isPackFileUrl(item.imageUrl))) {
    return null;
  }
  if (caption.length > network.captionMax) {
    return {
      error: `The caption is longer than ${network.label} allows (${network.captionMax}).`,
    };
  }
  const boardId = isZernioId(item.boardId) ? item.boardId : undefined;
  if (network.id === "pinterest" && !boardId) {
    return { error: "Pick a Pinterest board for the pin." };
  }
  return {
    accountId,
    ...(boardId && { boardId }),
    imageUrl: item.imageUrl as string,
    network: network.id,
    sizeId: String(item.sizeId),
  };
};

/**
 * The request as sent by the editor, or why it can't be sent. Each picture
 * must be in the site's own public store, at a size its network has.
 */
export const cleanPostRequest = (
  body: Record<string, unknown>,
  now = Date.now()
): SocialPostRequest | { error: string } => {
  const caption = typeof body.caption === "string" ? body.caption.trim() : "";
  if (caption.length > CAPTION_LIMIT) {
    return { error: "The caption is too long." };
  }
  const scheduledFor = cleanTime(body.scheduledFor, now);
  if (scheduledFor === "bad") {
    return { error: "That time can't be used. Pick one within a year." };
  }
  const raw = Array.isArray(body.items) ? body.items : [];
  const seen = new Set<string>();
  const items: SocialPostRequest["items"] = [];
  for (const entry of raw.slice(0, MAX_ITEMS)) {
    const result = cleanPostItem(entry, caption, seen);
    if (result === null) {
      continue;
    }
    if ("error" in result) {
      return result;
    }
    seen.add(result.accountId);
    items.push(result);
  }
  if (items.length === 0) {
    return { error: "Pick at least one linked account." };
  }
  return { caption, items, scheduledFor };
};
