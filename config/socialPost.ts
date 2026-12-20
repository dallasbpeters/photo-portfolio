import type { GuidePlatform } from "./guideSocialPosts.js";
import { isPackFileUrl } from "./socialPack.js";

/**
 * Posting a brand kit's social posts to the client's own accounts, through
 * Zernio (api/_lib/socialPosts.ts). Shared by the Social posts page, the
 * client's connect page and the API, so all three agree on which networks
 * there are and what a post is.
 *
 * Each kit has its own Zernio profile: the accounts the client connects go
 * on it, and its posts go only to those. The client connects from a link
 * (/connect/<token>) by signing in to the network itself; this app never
 * sees the password. Zernio keeps the schedule, so a scheduled post needs no
 * timer here. ZERNIO_API_KEY is the only setting.
 */

/** A network as Zernio names it, and the kit post kind it posts. */
export interface SocialNetwork {
  /** The longest caption the network takes. */
  captionMax: number;
  id: string;
  /** The Social posts kind that goes out on it ("instagram-post"). */
  kind: GuidePlatform;
  label: string;
  /** It goes out as a video (an MP4 the page makes), not a picture. */
  video?: boolean;
}

/** Networks a still picture can be posted to, each with its post kind. */
export const SOCIAL_NETWORKS: SocialNetwork[] = [
  {
    captionMax: 2200,
    id: "instagram",
    kind: "instagram-post",
    label: "Instagram",
  },
  // A Story: the same Instagram account, a video, with no caption.
  {
    captionMax: 2200,
    id: "instagram",
    kind: "instagram-story",
    label: "Instagram Stories",
    video: true,
  },
  {
    captionMax: 2200,
    id: "tiktok",
    kind: "tiktok-post",
    label: "TikTok",
    video: true,
  },
  {
    captionMax: 63_206,
    id: "facebook",
    kind: "facebook-post",
    label: "Facebook",
  },
  {
    captionMax: 3000,
    id: "linkedin",
    kind: "linkedin-post",
    label: "LinkedIn",
  },
  { captionMax: 280, id: "twitter", kind: "x-post", label: "X" },
  {
    captionMax: 500,
    id: "pinterest",
    kind: "pinterest-pin",
    label: "Pinterest",
  },
  {
    captionMax: 1500,
    id: "googlebusiness",
    kind: "google-business-post",
    label: "Google Business",
  },
];

export const networkOf = (id: unknown): SocialNetwork | undefined =>
  SOCIAL_NETWORKS.find((n) => n.id === id);

/** Each network once, for connecting an account (a Story is Instagram's). */
export const CONNECT_NETWORKS: SocialNetwork[] = SOCIAL_NETWORKS.filter(
  (n, i, all) => all.findIndex((m) => m.id === n.id) === i
);

/** Who a TikTok post is shown to, as TikTok names it. */
export const TIKTOK_PRIVACY = [
  { id: "PUBLIC_TO_EVERYONE", label: "Everyone" },
  { id: "MUTUAL_FOLLOW_FRIENDS", label: "Friends" },
  { id: "FOLLOWER_OF_CREATOR", label: "Followers" },
  { id: "SELF_ONLY", label: "Only me" },
] as const;

export type TikTokPrivacy = (typeof TIKTOK_PRIVACY)[number]["id"];

/**
 * What TikTok makes the poster choose for each video: who sees it, what
 * others may do with it, and that they agree to TikTok's music terms. None
 * has a default here: TikTok requires them chosen.
 */
export interface TikTokChoices {
  allowComment: boolean;
  allowDuet: boolean;
  allowStitch: boolean;
  /** Made with an AI video model: TikTok asks for it to be said. */
  madeWithAi: boolean;
  privacy: TikTokPrivacy;
}

const tiktokOf = (value: unknown): TikTokChoices | null => {
  if (!value || typeof value !== "object") {
    return null;
  }
  const v = value as Record<string, unknown>;
  const privacy = TIKTOK_PRIVACY.find((p) => p.id === v.privacy)?.id;
  // The poster agreed to TikTok's terms; without it TikTok refuses the post.
  if (!privacy || v.consent !== true) {
    return null;
  }
  return {
    allowComment: v.allowComment === true,
    allowDuet: v.allowDuet === true,
    allowStitch: v.allowStitch === true,
    madeWithAi: v.madeWithAi === true,
    privacy,
  };
};

/** The network a kind of post goes out on; none for a cover or a banner. */
export const networkForKind = (kind: unknown): SocialNetwork | undefined =>
  SOCIAL_NETWORKS.find((n) => n.kind === kind);

/** A connected account, as the pages show it. */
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

/** What the Social posts page shows about the kit's accounts. */
export interface KitSocial {
  accounts: SocialAccount[];
  /** False when ZERNIO_API_KEY is not set: nothing can be connected. */
  configured: boolean;
  /** The kit's short name in links (/brand/<slug>). */
  slug?: string;
  /** The token in the client's link to their Social posts page. */
  token: string | null;
}

/** What the client's connect page shows. */
export interface ConnectInfo {
  accounts: SocialAccount[];
  kitName: string;
}

export type SocialPostStatus =
  | "cancelled"
  | "error"
  | "pending"
  | "posted"
  | "scheduled";

/** One picture sent to one account, as stored and listed. */
export interface SocialPost {
  accountId: string | null;
  boardId: string | null;
  /** Set by hand on the network, and marked done here. */
  byHand: boolean;
  caption: string;
  createdAt: string;
  error: string | null;
  frameId: string | null;
  id: string;
  /** The file that was sent; empty when it was set by hand. */
  imageUrl: string;
  kind: string | null;
  network: string;
  postUrl: string | null;
  scheduledFor: string | null;
  status: SocialPostStatus;
}

/** What the Social posts page sends: one post, to one account. */
export interface SocialPostRequest {
  accountId: string;
  /** The app board the frame is on. */
  boardId: string;
  caption: string;
  frameId: string;
  /** The file posted: the picture, or a video network's MP4. */
  imageUrl: string;
  kind: GuidePlatform;
  network: string;
  /** The board a pin goes on: Pinterest needs one. */
  pinBoardId?: string;
  /** ISO time to post at, or null for now. */
  scheduledFor: string | null;
  /** TikTok's required choices; only on a TikTok post. */
  tiktok?: TikTokChoices;
}

/** How far ahead a post may be scheduled. */
const MAX_AHEAD_MS = 365 * 24 * 60 * 60 * 1000;
/** Zernio's ids: letters, digits, and nothing a path could be built from. */
const ID = /^[A-Za-z0-9_-]{1,64}$/;
/** The app's own ids (a board, a frame). */
const APP_ID = /^[\w-]{1,100}$/;

export const isZernioId = (v: unknown): v is string =>
  typeof v === "string" && ID.test(v);

const isAppId = (v: unknown): v is string =>
  typeof v === "string" && APP_ID.test(v);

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

/** The post as sent by the page, or why it can't be sent. */
export const cleanPostRequest = (
  body: Record<string, unknown>,
  now = Date.now()
): SocialPostRequest | { error: string } => {
  const network = networkForKind(body.kind);
  if (!network) {
    return { error: "This kind of post can't be posted from here." };
  }
  if (!isZernioId(body.accountId)) {
    return { error: "Pick an account to post to." };
  }
  if (!(isAppId(body.boardId) && isAppId(body.frameId))) {
    return { error: "The post has no frame." };
  }
  if (!isPackFileUrl(body.imageUrl)) {
    return { error: "The picture isn't in the site's store." };
  }
  const caption = typeof body.caption === "string" ? body.caption.trim() : "";
  if (caption.length > network.captionMax) {
    return {
      error: `The caption is longer than ${network.label} allows (${network.captionMax}).`,
    };
  }
  const pinBoardId = isZernioId(body.pinBoardId) ? body.pinBoardId : undefined;
  if (network.id === "pinterest" && !pinBoardId) {
    return { error: "Pick a Pinterest board for the pin." };
  }
  const scheduledFor = cleanTime(body.scheduledFor, now);
  if (scheduledFor === "bad") {
    return { error: "That time can't be used. Pick one within a year." };
  }
  const tiktok = network.id === "tiktok" ? tiktokOf(body.tiktok) : null;
  if (network.id === "tiktok" && !tiktok) {
    return {
      error:
        "Choose who can see the TikTok, and agree to TikTok's music terms.",
    };
  }
  return {
    accountId: body.accountId,
    boardId: body.boardId,
    caption,
    frameId: body.frameId,
    imageUrl: body.imageUrl as string,
    kind: network.kind,
    network: network.id,
    ...(pinBoardId && { pinBoardId }),
    scheduledFor,
    ...(tiktok && { tiktok }),
  };
};

/**
 * Google Business Profile photos: the one profile image Zernio can set. A
 * "Google Business · Profile" post is sent as a photo with a category.
 */
export const GBP_PHOTO_KIND = "google-business-profile";

export const GBP_CATEGORIES = [
  { id: "COVER", label: "Cover" },
  { id: "PROFILE", label: "Profile" },
  { id: "LOGO", label: "Logo" },
] as const;

export type GbpCategory = (typeof GBP_CATEGORIES)[number]["id"];

/**
 * Pictures no app can set (a LinkedIn banner, a Facebook cover): the PNG at
 * the right size, the page where it is changed, and what to click there.
 */
export interface HandStep {
  /** Where the picture is changed. */
  href: string;
  /** The network's name, as the page says it. */
  label: string;
  /** The network, for the post's history. */
  network: string;
  /** What to do on that page, in one short line. */
  steps: string;
}

export const HAND_STEPS: Partial<Record<GuidePlatform, HandStep>> = {
  // Business Hub has no API for photos yet: the owner uploads them.
  "chatgpt-profile": {
    href: "https://chatgpt.com/",
    label: "ChatGPT",
    network: "chatgpt",
    steps:
      "In the sidebar open Business Hub, then Edit business info, then Photos. Upload the PNG, drag it first if it's the cover, then Submit.",
  },
  "facebook-cover": {
    href: "https://www.facebook.com/pages/?category=your_pages",
    label: "Facebook",
    network: "facebook",
    steps: "Open the Page, then Edit cover photo, then Upload photo.",
  },
  "facebook-event": {
    href: "https://www.facebook.com/events/",
    label: "Facebook",
    network: "facebook",
    steps: "Open the event, then Edit, then change the cover photo.",
  },
  "linkedin-banner": {
    href: "https://www.linkedin.com/in/me/",
    label: "LinkedIn",
    network: "linkedin",
    steps:
      "On your profile, click the pencil on the banner, then Change photo.",
  },
  "linkedin-page": {
    href: "https://www.linkedin.com/",
    label: "LinkedIn",
    network: "linkedin",
    steps:
      "Open your company page as an admin, then Edit page, then Cover image.",
  },
  "youtube-video": {
    href: "https://studio.youtube.com/",
    label: "YouTube",
    network: "youtube",
    steps: "Open the video in YouTube Studio, then Details, then Thumbnail.",
  },
};

export const handStepFor = (kind: unknown): HandStep | undefined =>
  typeof kind === "string" ? HAND_STEPS[kind as GuidePlatform] : undefined;

/** A Google Business photo as the page sends it, or why it can't go. */
export const cleanPhotoRequest = (
  body: Record<string, unknown>
):
  | {
      accountId: string;
      boardId: string;
      category: GbpCategory;
      frameId: string;
      imageUrl: string;
    }
  | { error: string } => {
  const category = GBP_CATEGORIES.find((c) => c.id === body.category)?.id;
  if (!category) {
    return { error: "Pick Cover, Profile or Logo." };
  }
  if (!isZernioId(body.accountId)) {
    return { error: "Pick an account to send it to." };
  }
  if (!(isAppId(body.boardId) && isAppId(body.frameId))) {
    return { error: "The picture has no frame." };
  }
  if (!isPackFileUrl(body.imageUrl)) {
    return { error: "The picture isn't in the site's store." };
  }
  return {
    accountId: body.accountId,
    boardId: body.boardId,
    category,
    frameId: body.frameId,
    imageUrl: body.imageUrl as string,
  };
};

/** A picture set by hand, as the page reports it, or why it can't be. */
export const cleanHandDone = (
  body: Record<string, unknown>
):
  | { boardId: string; frameId: string; kind: GuidePlatform; network: string }
  | { error: string } => {
  const step = handStepFor(body.kind);
  if (!step) {
    return { error: "This kind of picture isn't set by hand." };
  }
  if (!(isAppId(body.boardId) && isAppId(body.frameId))) {
    return { error: "The picture has no frame." };
  }
  return {
    boardId: body.boardId,
    frameId: body.frameId,
    kind: body.kind as GuidePlatform,
    network: step.network,
  };
};
