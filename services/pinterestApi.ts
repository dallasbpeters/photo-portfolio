import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/** A pin, reduced to what a board item needs. */
export interface PinResult {
  altText: string | null;
  creditName: string | null;
  /** The pin itself, so the board links back to where the image came from. */
  creditUrl: string;
  imageUrl: string;
  thumbUrl: string | null;
}

/** A whole board, as its RSS feed lists it. */
export interface BoardResult {
  pins: PinResult[];
  title: string | null;
}

export interface PinterestBoard {
  cover: string | null;
  id: string;
  name: string;
  pinCount: number;
  secret: boolean;
}

export interface PinterestStatus {
  configured: boolean;
  connected: boolean;
  /** Reading through the studio's own token, not a sign-in. */
  studio: boolean;
  username: string | null;
}

const pinterestAccount = async <T>(
  query: Record<string, string>,
  fallback: string,
  method = "GET"
): Promise<T> => {
  const res = await fetch(
    `${apiBase()}/api/pinterest/account?${new URLSearchParams(query).toString()}`,
    { headers: jsonHeaders(), method }
  );
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

export const pinterestApi = {
  /**
   * Every pin a board publishes, from its public RSS feed.
   *
   * A feed carries a page of recent pins rather than the whole history, so a
   * long board comes back partial. Reading past that needs an approved app.
   */
  board: async (url: string): Promise<BoardResult> => {
    const res = await fetch(`${apiBase()}/api/pinterest/board`, {
      body: JSON.stringify({ url }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not read that board"));
    }
    return (await res.json()) as BoardResult;
  },
  /** Every board on the connected account. */
  boards: async (): Promise<PinterestBoard[]> =>
    (
      await pinterestAccount<{ boards: PinterestBoard[] }>(
        { action: "boards" },
        "Could not load your boards"
      )
    ).boards,

  /** The consent URL; the browser goes there and comes back to `returnTo`. */
  connect: async (returnTo: string): Promise<string> =>
    (
      await pinterestAccount<{ url: string }>(
        { action: "connect", returnTo },
        "Could not connect to Pinterest"
      )
    ).url,

  disconnect: (): Promise<unknown> =>
    pinterestAccount({}, "Could not disconnect Pinterest", "DELETE"),

  /** One page of a connected board's pins. */
  pins: (
    board: string,
    bookmark: string | null
  ): Promise<{ bookmark: string | null; pins: PinResult[] }> =>
    pinterestAccount(
      { action: "pins", board, ...(bookmark ? { bookmark } : {}) },
      "Could not load the pins"
    ),

  /** Resolves a single pasted pin link. */
  resolve: async (url: string): Promise<PinResult> => {
    const res = await fetch(`${apiBase()}/api/pinterest/pin`, {
      body: JSON.stringify({ url }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not read that pin"));
    }
    return (await res.json()) as PinResult;
  },

  status: (): Promise<PinterestStatus> =>
    pinterestAccount({ action: "status" }, "Could not check Pinterest"),
};
