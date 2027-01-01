import type { AssetStatus } from "../config/assetLibrary";
import type { BrandLogoSelection } from "../config/brandLogoSelection";
import type {
  BrandFile,
  BrandSharing,
  ClientHome,
  ClientPack,
  DeckCopy,
  DeckKind,
  Stationery,
} from "../config/clientBrand";
import type { Board } from "../types";
import type { BrandKit, BrandKitComment } from "./brandKitService";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";
import type { ShareEmail } from "./sharingService";

/**
 * A brand shared with its clients: the client's own area
 * (api/_lib/clientBrands.ts) and the admin's sharing of it
 * (api/_lib/brandSharing.ts).
 */

const call = async <T>(
  path: string,
  fallback: string,
  body?: Record<string, unknown>
): Promise<T> => {
  const res = await fetch(`${apiBase()}/api/${path}`, {
    body: body ? JSON.stringify(body) : undefined,
    headers: jsonHeaders(),
    method: body ? "POST" : "GET",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (res.status === 204 ? null : await res.json()) as T;
};

const brandPath = (kitId: string, part = ""): string =>
  `collections?portal=brand&kit=${encodeURIComponent(kitId)}${part}`;

const sharingPath = (kitId: string): string =>
  `brand-kits/${encodeURIComponent(kitId)}?part=clients`;

/** The client's side. */
export const clientBrandsApi = {
  /** Adds a new comment thread to one shared deliverable. */
  commentOnDeliverable: (kitId: string, anchor: string, body: string) =>
    call<{ id: string }>("collections", "Could not save your comment", {
      action: "portal.brandComment",
      anchor,
      body,
      kitId,
    }),
  /** The words clients put in the brand's canvas designs. */
  copies: (kitId: string) =>
    call<DeckCopy[]>(brandPath(kitId, "&copies=1"), "Could not load them"),
  deck: (id: string) =>
    call<Board>(
      `collections?portal=deck&id=${encodeURIComponent(id)}`,
      "Could not load the slides"
    ),
  deleteCopy: (kitId: string, id: string) =>
    call<null>("collections", "Could not delete it", {
      action: "portal.copyDelete",
      id,
      kitId,
    }),
  deleteStationery: (kitId: string, id: string) =>
    call<null>("collections", "Could not delete it", {
      action: "portal.stationeryDelete",
      id,
      kitId,
    }),
  /** The client's comments and replies on one shared deliverable. */
  deliverableComments: (kitId: string) =>
    call<BrandKitComment[]>(
      `collections?portal=brand-comments&kit=${encodeURIComponent(kitId)}`,
      "Could not load the comments"
    ),
  deliverableDeck: (kitId: string, boardId: string, itemId: string) =>
    call<{ frameId: string; id: string }>(
      "collections",
      "Could not open that deliverable",
      {
        action: "portal.deliverableDeck",
        boardId,
        itemId,
        kitId,
      }
    ),
  designMd: async (kitId: string): Promise<string> =>
    (
      await call<{ markdown: string }>(
        brandPath(kitId, "&design=1"),
        "Couldn't make the DESIGN.md"
      )
    ).markdown,
  files: (kitId: string) =>
    call<BrandFile[]>(brandPath(kitId, "&files=1"), "Could not load the files"),
  /** `kitId` is the one brand an admin looks at. */
  home: (kitId: string | null) =>
    call<ClientHome>(
      `collections?portal=home${kitId ? `&kit=${encodeURIComponent(kitId)}` : ""}`,
      "Could not load your brand"
    ),
  kit: (kitId: string) =>
    call<BrandKit>(brandPath(kitId), "Could not load the brand"),
  logoComment: (kitId: string, optionId: string, body: string) =>
    call<{ id: string }>("collections", "Could not save your comment", {
      action: "portal.logoComment",
      body,
      kitId,
      optionId,
    }),
  /** Saves only what changed, so two quick answers cannot undo each other. */
  logoFeedback: (
    kitId: string,
    optionId: string,
    change: { rating?: number | null; selected?: boolean }
  ) =>
    call<{ ok: true }>("collections", "Could not save your logo feedback", {
      action: "portal.logoFeedback",
      kitId,
      optionId,
      ...change,
    }),
  logoSelection: (kitId: string) =>
    call<BrandLogoSelection>(
      brandPath(kitId, "&logos=1"),
      "Could not load logo options"
    ),
  /** Keeps a picture made in the client area among the brand's files. */
  made: (
    kitId: string,
    file: { height: number; title: string; url: string; width: number }
  ) =>
    call<{ url: string }>("collections", "Could not save the picture", {
      action: "portal.made",
      kitId,
      ...file,
    }),
  move: (kitId: string, urls: string[], status: AssetStatus) =>
    call<{ urls: string[] }>("collections", "Could not move it", {
      action: "portal.move",
      kitId,
      status,
      urls,
    }),
  packs: (kitId: string) =>
    call<ClientPack[]>(brandPath(kitId, "&packs=1"), "Could not load them"),
  saveCopy: (
    kitId: string,
    copy: Pick<DeckCopy, "deckId" | "name" | "texts" | "words"> & {
      id?: string;
    }
  ) =>
    call<{ id: string }>("collections", "Could not save it", {
      action: "portal.copySave",
      kitId,
      ...copy,
    }),
  saveStationery: (
    kitId: string,
    item: Pick<Stationery, "kind" | "name" | "sides"> & {
      /** The design a client's new copy starts from. */
      from?: string;
      id?: string;
    }
  ) =>
    call<{ id: string }>("collections", "Could not save it", {
      action: "portal.stationerySave",
      kitId,
      ...item,
    }),
  /** The social packs made from the brand's posts and designs. */
  /** The key to the brand's Social posts desk; null when posting is off. */
  socialLink: (kitId: string) =>
    call<{ token: string | null }>(
      brandPath(kitId, "&social=1"),
      "Could not load the social posts"
    ),
  stationery: (kitId: string) =>
    call<Stationery[]>(
      brandPath(kitId, "&stationery=1"),
      "Could not load the cards and letterheads"
    ),
};

/** The admin's side. */
export const brandSharingApi = {
  addDeck: (
    kitId: string,
    boardId: string,
    name?: string,
    kind: DeckKind = "slides",
    frameId?: string
  ) =>
    call<BrandSharing>(sharingPath(kitId), "Could not add the slide deck", {
      action: "addDeck",
      boardId,
      frameId,
      kind,
      name,
    }),
  load: (kitId: string) =>
    call<BrandSharing>(sharingPath(kitId), "Could not load the clients"),
  logoOptions: (kitId: string) =>
    call<BrandLogoSelection>(
      `brand-kits/${encodeURIComponent(kitId)}?part=logo-options`,
      "Could not load logo options"
    ),
  pairCard: (kitId: string, frontId: string, backId: string | null) =>
    call<BrandSharing>(sharingPath(kitId), "Could not pair the cards", {
      action: "pairCard",
      backId: backId ?? "",
      frontId,
    }),
  removeDeck: (kitId: string, deckId: string) =>
    call<BrandSharing>(sharingPath(kitId), "Could not take it off", {
      action: "removeDeck",
      deckId,
    }),
  /** A canvas design's name on the client page. */
  renameDeck: (kitId: string, deckId: string, name: string) =>
    call<BrandSharing>(sharingPath(kitId), "Could not rename it", {
      action: "renameDeck",
      deckId,
      name,
    }),
  saveLogoOptions: (kitId: string, logos: { label: string; url: string }[]) =>
    call<{ ok: true }>(
      `brand-kits/${encodeURIComponent(kitId)}?part=logo-options`,
      "Could not save logo options",
      { logos }
    ),
  /** The picture tools the brand's clients may use; null for all of them. */
  setBrandTools: (kitId: string, tools: string[] | null) =>
    call<BrandSharing>(sharingPath(kitId), "Could not save the tools", {
      action: "setBrandTools",
      tools,
    }),
  setDeckBoard: (kitId: string, deckId: string, boardId: string) =>
    call<BrandSharing>(sharingPath(kitId), "Could not change the canvas", {
      action: "setDeckBoard",
      boardId,
      deckId,
    }),
  /** One client's own picture tools; null to follow the brand's list. */
  setTools: (kitId: string, userId: string, tools: string[] | null) =>
    call<BrandSharing>(sharingPath(kitId), "Could not save the tools", {
      action: "setTools",
      tools,
      userId,
    }),
  share: (kitId: string, email: string) =>
    call<BrandSharing & { emailed?: ShareEmail }>(
      sharingPath(kitId),
      "Could not share it",
      { action: "share", email }
    ),
  unshare: (kitId: string, userId: string) =>
    call<BrandSharing>(sharingPath(kitId), "Could not take it back", {
      action: "unshare",
      userId,
    }),
};
