import { XMLParser } from "fast-xml-parser";

/**
 * A news feed (RSS or Atom) as raw stories in the shape storiesFrom reads:
 * title, summary, url, published, and the feed's own name as the source.
 * Nothing here fetches; the feed connector does.
 */

const parser = new XMLParser({
  attributeNamePrefix: "",
  ignoreAttributes: false,
  textNodeName: "#text",
});

type Node = Record<string, unknown>;

const isNode = (v: unknown): v is Node =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const list = (v: unknown): unknown[] => {
  if (Array.isArray(v)) {
    return v;
  }
  return v === undefined ? [] : [v];
};

/** A text node's words, whether plain, CDATA or {#text}. */
const words = (v: unknown): string => {
  if (typeof v === "string" || typeof v === "number") {
    return String(v);
  }
  return isNode(v) && "#text" in v ? String(v["#text"] ?? "") : "";
};

/** An Atom link: the alternate one, else the first. */
const atomLink = (v: unknown): string => {
  const links = list(v).filter(isNode);
  const alternate =
    links.find((l) => !l.rel || l.rel === "alternate") ?? links[0];
  return typeof alternate?.href === "string" ? alternate.href : words(v);
};

const LOOKS_LIKE_XML = /^\s*</;

/** "Mon, 07 Dec 2026 09:00:00 GMT" or an ISO date, as ISO; else blank. */
const isoDate = (value: string) => {
  const time = Date.parse(value);
  return Number.isNaN(time) ? "" : new Date(time).toISOString();
};

export const isXml = (body: string) => LOOKS_LIKE_XML.test(body);

/** Every item in an RSS or Atom document, with its feed's name. */
export const rssStories = (xml: string): Node[] => {
  const doc = parser.parse(xml) as Node;
  const rss = isNode(doc.rss) ? doc.rss : null;
  const channel = rss && isNode(rss.channel) ? rss.channel : null;
  if (channel) {
    const source = words(channel.title);
    return list(channel.item)
      .filter(isNode)
      .map((item) => ({
        id: words(item.guid) || words(item.link) || undefined,
        published: isoDate(words(item.pubDate) || words(item["dc:date"])),
        source_name: source,
        summary: words(item.description) || words(item["content:encoded"]),
        title: words(item.title),
        url: words(item.link),
      }));
  }
  const feed = isNode(doc.feed) ? doc.feed : null;
  if (feed) {
    const source = words(feed.title);
    return list(feed.entry)
      .filter(isNode)
      .map((entry) => ({
        id: words(entry.id) || undefined,
        published: isoDate(words(entry.published) || words(entry.updated)),
        source_name: source,
        summary: words(entry.summary) || words(entry.content),
        title: words(entry.title),
        url: atomLink(entry.link),
      }));
  }
  return [];
};
