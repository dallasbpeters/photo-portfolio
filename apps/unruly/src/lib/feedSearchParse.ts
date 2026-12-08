/**
 * Finding news feeds to add: what each search source sends back, read into
 * one shape. Plain functions over the answers, so they can be tested
 * without the network (lib/feedSearch does the fetching).
 */

export type FeedSource =
  | "substack"
  | "feedly"
  | "google-news"
  | "hacker-news"
  | "site";

export interface FeedHit {
  /** One line on what it is, when the source says. */
  about: string | null;
  /** The feed's own address: what gets added. */
  feed: string;
  icon: string | null;
  name: string;
  /** The site or newsletter, for a person to look at first. */
  site: string | null;
  source: FeedSource;
  /** Readers on Feedly, a rough sign of how much it is read. */
  subscribers: number | null;
}

const MAX_ABOUT = 160;
const HTTP = /^https?:\/\//i;
const PLAIN_HTTP = /^http:\/\//i;
const TRAILING_SLASHES = /\/+$/;
const SUBDOMAIN = /^[a-z0-9-]+$/i;
const SPACE = /\s/;

const clip = (text: unknown): string | null => {
  if (typeof text !== "string" || !text.trim()) {
    return null;
  }
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > MAX_ABOUT ? `${clean.slice(0, MAX_ABOUT)}…` : clean;
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

/** A Substack publication's feed: its own domain's /feed, or the subdomain's. */
export const substackFeed = (pub: {
  custom_domain?: unknown;
  subdomain?: unknown;
}): string | null => {
  const own = str(pub.custom_domain);
  if (own) {
    return `https://${own.replace(HTTP, "").replace(TRAILING_SLASHES, "")}/feed`;
  }
  const sub = str(pub.subdomain);
  return sub && SUBDOMAIN.test(sub) ? `https://${sub}.substack.com/feed` : null;
};

/**
 * Substack's search (substack.com/api/v1/top/search): the publications
 * behind the people and posts it finds, each once.
 */
/** The publications one search item names: a post's, or a person's. */
const publicationsIn = (item: unknown): Record<string, unknown>[] => {
  if (!isRecord(item)) {
    return [];
  }
  const people = (Array.isArray(item.results) ? item.results : [])
    .map((r) => (isRecord(r) ? r.primaryPublication : null))
    .filter(isRecord);
  return isRecord(item.publication) ? [item.publication, ...people] : people;
};

export const parseSubstack = (body: unknown): FeedHit[] => {
  const items = isRecord(body) && Array.isArray(body.items) ? body.items : [];
  const pubs = items.flatMap(publicationsIn);
  const hits = new Map<string, FeedHit>();
  for (const pub of pubs) {
    const feed = substackFeed(pub);
    const name = str(pub.name);
    if (!(feed && name) || hits.has(feed)) {
      continue;
    }
    hits.set(feed, {
      about: clip(pub.hero_text ?? pub.description),
      feed,
      icon: str(pub.logo_url),
      name,
      site: feed.slice(0, -"/feed".length),
      source: "substack",
      subscribers: null,
    });
  }
  return [...hits.values()];
};

/** Feedly's feed search (cloud.feedly.com/v3/search/feeds). */
export const parseFeedly = (body: unknown): FeedHit[] => {
  const results =
    isRecord(body) && Array.isArray(body.results) ? body.results : [];
  return results.flatMap((r): FeedHit[] => {
    if (!isRecord(r)) {
      return [];
    }
    const id = str(r.feedId) ?? str(r.id) ?? "";
    // Feeds are only read over https; nearly every site serves both.
    const feed = id.startsWith("feed/")
      ? id.slice(5).replace(PLAIN_HTTP, "https://")
      : null;
    const name = str(r.title);
    if (!(feed && HTTP.test(feed) && name)) {
      return [];
    }
    return [
      {
        about: clip(r.description),
        feed,
        icon: str(r.iconUrl) ?? str(r.visualUrl),
        name,
        site: str(r.website),
        source: "feedly",
        subscribers: typeof r.subscribers === "number" ? r.subscribers : null,
      },
    ];
  });
};

/**
 * Feeds made from the words themselves: every new Google News story and
 * every new Hacker News post that matches. Nothing to look up.
 */
export const topicFeeds = (query: string): FeedHit[] => {
  const q = encodeURIComponent(query.trim());
  if (!q) {
    return [];
  }
  return [
    {
      about: `Every new news story about "${query.trim()}", from Google News.`,
      feed: `https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`,
      icon: null,
      name: `Google News: ${query.trim()}`,
      site: `https://news.google.com/search?q=${q}`,
      source: "google-news",
      subscribers: null,
    },
    {
      about: `New Hacker News posts about "${query.trim()}" with at least 10 points.`,
      feed: `https://hnrss.org/newest?q=${q}&points=10`,
      icon: null,
      name: `Hacker News: ${query.trim()}`,
      site: `https://hn.algolia.com/?q=${q}`,
      source: "hacker-news",
      subscribers: null,
    },
  ];
};

const FEED_TYPES = /application\/(rss|atom|feed)\+xml/i;
const LINK_TAG = /<link\b[^>]*>/gi;
const ATTR = /([a-z-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi;

const attrsOf = (tag: string) => {
  const attrs: Partial<Record<string, string>> = {};
  for (const m of tag.matchAll(ATTR)) {
    attrs[(m[1] ?? "").toLowerCase()] = m[3] ?? m[4] ?? m[5] ?? "";
  }
  return attrs;
};

/**
 * The feeds a web page names in its head (<link rel="alternate"
 * type="application/rss+xml">), as full addresses.
 */
export const discoverFeeds = (html: string, pageUrl: string): FeedHit[] => {
  const hits = new Map<string, FeedHit>();
  for (const tag of html.match(LINK_TAG) ?? []) {
    const a = attrsOf(tag);
    if (
      !(
        a.rel?.toLowerCase().includes("alternate") &&
        FEED_TYPES.test(a.type ?? "")
      )
    ) {
      continue;
    }
    if (!(a.href && URL.canParse(a.href, pageUrl))) {
      continue;
    }
    const feed = new URL(a.href, pageUrl).toString();
    if (!HTTP.test(feed) || hits.has(feed)) {
      continue;
    }
    hits.set(feed, {
      about: null,
      feed,
      icon: null,
      name: a.title?.trim() || new URL(pageUrl).hostname,
      site: pageUrl,
      source: "site",
      subscribers: null,
    });
  }
  return [...hits.values()];
};

/** A typed address, made whole: "example.com" becomes https://example.com. */
export const asAddress = (query: string): string | null => {
  const q = query.trim();
  if (!q || SPACE.test(q)) {
    return null;
  }
  const withScheme = HTTP.test(q) ? q : `https://${q}`;
  if (!URL.canParse(withScheme)) {
    return null;
  }
  const url = new URL(withScheme);
  return url.hostname.includes(".") ? url.toString() : null;
};
