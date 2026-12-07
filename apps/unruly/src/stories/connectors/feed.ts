import "server-only";
import { storiesFrom } from "../model";
import type { StoryConnector } from "./types";

/**
 * Any JSON feed: its address, with its token sent as a bearer token when
 * the feed wants one. Both are set on the Admin page (or STORIES_URL and
 * STORIES_TOKEN). Read on the server, so the token never reaches a
 * browser. Kept five minutes between reads.
 */
export const feedConnector: StoryConnector = {
  configured: (config) => Boolean(config.url),
  key: "feed",
  load: async ({ token, url }) => {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      throw new Error(`The feed answered ${res.status}`);
    }
    return storiesFrom(await res.json());
  },
  name: "the story feed",
};
