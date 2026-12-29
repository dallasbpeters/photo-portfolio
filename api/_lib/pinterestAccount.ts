import {
  PINTEREST_API,
  PINTEREST_AUTHORIZE_URL,
  PINTEREST_CLIENT_ID,
  PINTEREST_CLIENT_SECRET,
  PINTEREST_REDIRECT_URI,
  PINTEREST_SCOPES,
  PINTEREST_STUDIO_TOKEN,
} from "../../config/pinterest.js";
import type { getSql } from "./db.js";
import type { PinResult } from "./pinterest.js";

type Sql = ReturnType<typeof getSql>;

/**
 * The admin's own Pinterest account (API v5): the OAuth tokens, kept per
 * user in pinterest_tokens and refreshed just before use, and the boards and
 * pins read with them. The browser never sees a token.
 */

interface Tokens {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
}

export const authorizeUrl = (state: string): string =>
  `${PINTEREST_AUTHORIZE_URL}?${new URLSearchParams({
    client_id: PINTEREST_CLIENT_ID,
    redirect_uri: PINTEREST_REDIRECT_URI,
    response_type: "code",
    scope: PINTEREST_SCOPES,
    state,
  }).toString()}`;

const tokenRequest = async (body: URLSearchParams): Promise<Tokens> => {
  const res = await fetch(`${PINTEREST_API}/oauth/token`, {
    body,
    headers: {
      Authorization: `Basic ${Buffer.from(`${PINTEREST_CLIENT_ID}:${PINTEREST_CLIENT_SECRET}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    method: "POST",
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    message?: string;
    refresh_token?: string;
  };
  if (!(res.ok && json.access_token)) {
    throw new Error(
      json.message ?? `Pinterest token exchange failed (${res.status})`
    );
  }
  return {
    accessToken: json.access_token,
    expiresIn: json.expires_in ?? 2_592_000,
    refreshToken: json.refresh_token ?? "",
  };
};

export const exchangeCode = (code: string): Promise<Tokens> =>
  tokenRequest(
    new URLSearchParams({
      code,
      grant_type: "authorization_code",
      redirect_uri: PINTEREST_REDIRECT_URI,
    })
  );

const pinterestGet = async <T>(token: string, path: string): Promise<T> => {
  const res = await fetch(`${PINTEREST_API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = (await res.json().catch(() => ({}))) as T & {
    message?: string;
  };
  if (!res.ok) {
    throw new Error(json.message ?? `Pinterest answered ${res.status}`);
  }
  return json;
};

/** The account name a token belongs to, or null. */
export const accountName = async (token: string): Promise<string | null> =>
  (
    await pinterestGet<{ username?: string }>(token, "/user_account").catch(
      () => ({ username: undefined })
    )
  ).username ?? null;

export const saveTokens = async (
  sql: Sql,
  userId: string,
  tokens: Tokens
): Promise<void> => {
  const account = await pinterestGet<{ username?: string }>(
    tokens.accessToken,
    "/user_account"
  ).catch(() => ({ username: undefined }));
  await sql`
    INSERT INTO pinterest_tokens
      (user_id, access_token, refresh_token, expires_at, username)
    VALUES (${userId}, ${tokens.accessToken}, ${tokens.refreshToken},
      now() + (${tokens.expiresIn} || ' seconds')::interval,
      ${account.username ?? null})
    ON CONFLICT (user_id) DO UPDATE
    SET access_token = EXCLUDED.access_token,
        refresh_token = CASE WHEN EXCLUDED.refresh_token = ''
          THEN pinterest_tokens.refresh_token ELSE EXCLUDED.refresh_token END,
        expires_at = EXCLUDED.expires_at,
        username = COALESCE(EXCLUDED.username, pinterest_tokens.username),
        updated_at = now()`;
};

export const clearTokens = async (sql: Sql, userId: string): Promise<void> => {
  await sql`DELETE FROM pinterest_tokens WHERE user_id = ${userId}`;
};

/** A working token and the account name, refreshed when near expiry. */
export const usableToken = async (
  sql: Sql,
  userId: string
): Promise<{
  studio: boolean;
  token: string;
  username: string | null;
} | null> => {
  const [row] = (await sql`
    SELECT access_token, refresh_token, expires_at, username
    FROM pinterest_tokens WHERE user_id = ${userId}`) as {
    access_token: string;
    expires_at: string;
    refresh_token: string;
    username: string | null;
  }[];
  if (!row) {
    // Not signed in: the studio's own token, when there is one.
    return PINTEREST_STUDIO_TOKEN
      ? { studio: true, token: PINTEREST_STUDIO_TOKEN, username: null }
      : null;
  }
  // A day early: the token lasts 30 days, so there is no need to cut it fine.
  if (Date.parse(row.expires_at) - Date.now() > 86_400_000) {
    return { studio: false, token: row.access_token, username: row.username };
  }
  const fresh = await tokenRequest(
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: row.refresh_token,
    })
  );
  await saveTokens(sql, userId, fresh);
  return { studio: false, token: fresh.accessToken, username: row.username };
};

export interface PinterestBoard {
  cover: string | null;
  id: string;
  name: string;
  pinCount: number;
  secret: boolean;
}

interface BoardsPage {
  bookmark?: string | null;
  items?: {
    id: string;
    media?: { image_cover_url?: string | null };
    name?: string;
    pin_count?: number;
    privacy?: string;
  }[];
}

/** Every board on the account, page by page. */
export const listBoards = async (token: string): Promise<PinterestBoard[]> => {
  const boards: PinterestBoard[] = [];
  let bookmark: string | null = null;
  do {
    const query = new URLSearchParams({ page_size: "100" });
    if (bookmark) {
      query.set("bookmark", bookmark);
    }
    // biome-ignore lint/performance/noAwaitInLoops: the loop is the paging — each page names the next.
    const page: BoardsPage = await pinterestGet(
      token,
      `/boards?${query.toString()}`
    );
    for (const b of page.items ?? []) {
      boards.push({
        cover: b.media?.image_cover_url ?? null,
        id: b.id,
        name: b.name ?? "Untitled board",
        pinCount: b.pin_count ?? 0,
        secret: b.privacy === "SECRET",
      });
    }
    bookmark = page.bookmark ?? null;
  } while (bookmark && boards.length < 1000);
  return boards;
};

type Images = Record<string, { height?: number; url?: string; width?: number }>;

/** The biggest picture Pinterest offers, and a small one for the grid. */
const picturesOf = (images: Images | undefined) => {
  const all = Object.values(images ?? {}).filter((i) => i.url);
  const big = all.reduce<(typeof all)[number] | null>(
    (best, i) => ((i.width ?? 0) > (best?.width ?? 0) ? i : best),
    null
  );
  return {
    image: big?.url ?? null,
    thumb:
      images?.["400x300"]?.url ?? images?.["600x"]?.url ?? big?.url ?? null,
  };
};

/** One page of a board's pins, and the bookmark for the next. */
export const boardPins = async (
  token: string,
  boardId: string,
  bookmark: string | null
): Promise<{ bookmark: string | null; pins: PinResult[] }> => {
  const query = new URLSearchParams({ page_size: "50" });
  if (bookmark) {
    query.set("bookmark", bookmark);
  }
  const page = await pinterestGet<{
    bookmark?: string | null;
    items?: {
      alt_text?: string | null;
      id: string;
      media?: { images?: Images; media_type?: string };
      title?: string | null;
    }[];
  }>(token, `/boards/${encodeURIComponent(boardId)}/pins?${query.toString()}`);
  const pins = (page.items ?? []).flatMap((p) => {
    const { image, thumb } = picturesOf(p.media?.images);
    return image
      ? [
          {
            altText: p.alt_text || p.title || null,
            creditName: null,
            creditUrl: `https://www.pinterest.com/pin/${p.id}/`,
            imageUrl: image,
            thumbUrl: thumb,
          },
        ]
      : [];
  });
  return { bookmark: page.bookmark ?? null, pins };
};
