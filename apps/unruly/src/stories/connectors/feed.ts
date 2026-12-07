import "server-only";
import { storiesFrom } from "../model";
import type { StoryConnector } from "./types";

/**
 * Any JSON feed: STORIES_URL, with STORIES_TOKEN sent as a bearer token
 * when the feed wants one. Read on the server, so the token never reaches
 * a browser. Kept five minutes between reads.
 */
export const feedConnector: StoryConnector = {
  configured: () => Boolean(process.env.STORIES_URL),
  load: async () => {
    const url = process.env.STORIES_URL ?? "";
    const token = process.env.STORIES_TOKEN;
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      next: { revalidate: 300 },
    });
    if (!res.ok) {
      throw new Error(`The feed answered ${res.status}`);
    }
    return storiesFrom(await res.json());
  },
  name: "the story feed",
};
