import "server-only";
import {
  asAddress,
  discoverFeeds,
  type FeedHit,
  parseFeedly,
  parseSubstack,
  topicFeeds,
} from "./feedSearchParse";

/**
 * Finding feeds to add, by words or by a site's address.
 *
 * Words: feeds made from them (Google News, Hacker News), then Substack
 * newsletters, then news sites and blogs from Feedly's index. Each source
 * has a few seconds; one that fails or is slow is left out, not waited on.
 *
 * An address: the feed itself, a Substack's /feed, or the feeds the page
 * names in its head.
 */

const WAIT_MS = 6000;
const MAX_PAGE = 1_000_000;
const MAX_HITS = 30;
const AGENT =
  "Mozilla/5.0 (compatible; UnrulyAuthors/1.0; +https://www.unruly-authors.com)";
const SUBSTACK_HOST = /^([a-z0-9-]+)\.substack\.com$/i;
const XML_TYPE = /(rss|atom|xml)/i;
const SCHEME = /^https?:\/\//i;
const TRAILING_SLASHES = /\/+$/;

const getJson = async (url: string): Promise<unknown> => {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": AGENT },
    signal: AbortSignal.timeout(WAIT_MS),
  });
  if (!res.ok) {
    throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  }
  return res.json();
};

const fromSubstack = async (query: string) =>
  parseSubstack(
    await getJson(
      `https://substack.com/api/v1/top/search?query=${encodeURIComponent(query)}`
    )
  );

const fromFeedly = async (query: string) =>
  parseFeedly(
    await getJson(
      `https://cloud.feedly.com/v3/search/feeds?query=${encodeURIComponent(query)}&count=20&locale=en`
    )
  );

/** The feeds behind one address: itself, a Substack's, or the page's. */
const fromAddress = async (address: string): Promise<FeedHit[]> => {
  const url = new URL(address);
  if (url.protocol !== "https:") {
    return [];
  }
  const substack = url.hostname.match(SUBSTACK_HOST);
  if (substack) {
    const feed = `https://${url.hostname}/feed`;
    return [
      {
        about: null,
        feed,
        icon: null,
        name: substack[1] ?? url.hostname,
        site: `https://${url.hostname}`,
        source: "substack",
        subscribers: null,
      },
    ];
  }
  const res = await fetch(url, {
    headers: { "User-Agent": AGENT },
    redirect: "follow",
    signal: AbortSignal.timeout(WAIT_MS),
  });
  if (!res.ok) {
    return [];
  }
  const type = res.headers.get("content-type") ?? "";
  const text = (await res.text()).slice(0, MAX_PAGE);
  if (XML_TYPE.test(type) || text.trimStart().startsWith("<?xml")) {
    return [
      {
        about: null,
        feed: res.url || address,
        icon: null,
        name: url.hostname,
        site: `https://${url.hostname}`,
        source: "site",
        subscribers: null,
      },
    ];
  }
  return discoverFeeds(text, res.url || address);
};

const settled = async (jobs: Promise<FeedHit[]>[]) =>
  (await Promise.allSettled(jobs)).flatMap((r) =>
    r.status === "fulfilled" ? r.value : []
  );

/** Each feed once, in the order found, and not too many. */
const unique = (hits: FeedHit[]) => {
  const seen = new Set<string>();
  return hits
    .filter((h) => {
      const key = h.feed.replace(SCHEME, "").replace(TRAILING_SLASHES, "");
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .slice(0, MAX_HITS);
};

export const searchFeeds = async (query: string): Promise<FeedHit[]> => {
  const q = query.trim();
  if (!q) {
    return [];
  }
  const address = asAddress(q);
  if (address) {
    const atAddress = unique(await settled([fromAddress(address)]));
    // "node.js" looks like an address too: if it names no feed, and wasn't
    // typed as a link, search for it as words.
    if (atAddress.length || SCHEME.test(q)) {
      return atAddress;
    }
  }
  const found = await settled([fromSubstack(q), fromFeedly(q)]);
  return unique([...topicFeeds(q), ...found]);
};
