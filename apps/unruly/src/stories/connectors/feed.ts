import "server-only";
import { type Story, storiesFrom } from "../model";
import { isXml, rssStories } from "../rss";
import type { StoryConnector } from "./types";

/**
 * News feeds: one address or several, one per line, set on the Admin page
 * (or STORIES_URL). Each may be RSS, Atom or a JSON list of stories; the
 * token, when set, goes to every one as a bearer token. Read on the
 * server, so the token never reaches a browser; kept five minutes. Stories
 * from all of them are merged, newest first. A feed that fails is skipped
 * while the others still show; all failing is an error.
 */

const LINES = /[\n,]+/;

export const feedAddresses = (value: string) =>
  value
    .split(LINES)
    .map((a) => a.trim())
    .filter(Boolean);

const readOne = async (url: string, token: string): Promise<Story[]> => {
  const res = await fetch(url, {
    headers: {
      Accept:
        "application/rss+xml, application/atom+xml, application/xml, application/json;q=0.9, */*;q=0.5",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  }
  const body = await res.text();
  return storiesFrom(isXml(body) ? rssStories(body) : JSON.parse(body));
};

export const feedConnector: StoryConnector = {
  configured: (config) => feedAddresses(config.url).length > 0,
  key: "feed",
  load: async ({ token, url }) => {
    const results = await Promise.allSettled(
      feedAddresses(url).map((address) => readOne(address, token))
    );
    const stories = results.flatMap((r) =>
      r.status === "fulfilled" ? r.value : []
    );
    const failed = results.find((r) => r.status === "rejected");
    if (!stories.length && failed?.status === "rejected") {
      throw failed.reason instanceof Error
        ? failed.reason
        : new Error("The feeds couldn't be read");
    }
    const seen = new Set<string>();
    return stories
      .filter((s) => !seen.has(s.id) && seen.add(s.id))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  },
  name: "news feeds",
};
