import { expect, it } from "vitest";
import { isXml, rssStories } from "../../../../../apps/unruly/src/stories/rss";

/** News feeds come as RSS or Atom; both become stories with dates. */

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>Robot Report</title>
<item><title>Cobots at scale</title><link>https://r.example/a</link><guid>a1</guid>
<description><![CDATA[<p>Plants add <b>cobots</b>.</p>]]></description>
<pubDate>Mon, 07 Dec 2026 09:00:00 GMT</pubDate></item></channel></rss>`;

const ATOM = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Lab notes</title>
<entry><title>Grippers</title><id>urn:g1</id><link rel="alternate" href="https://l.example/g"/>
<summary>Simpler hands.</summary><updated>2026-12-06T10:00:00Z</updated></entry></feed>`;

it("reads an RSS item: title, link, words, date and the feed's name", () => {
  const [item] = rssStories(RSS);
  expect(item).toMatchObject({
    id: "a1",
    published: "2026-12-07T09:00:00.000Z",
    source_name: "Robot Report",
    title: "Cobots at scale",
    url: "https://r.example/a",
  });
  expect(String(item?.summary)).toContain("cobots");
});

it("reads an Atom entry, its link from the href", () => {
  const [entry] = rssStories(ATOM);
  expect(entry).toMatchObject({
    id: "urn:g1",
    published: "2026-12-06T10:00:00.000Z",
    source_name: "Lab notes",
    title: "Grippers",
    url: "https://l.example/g",
  });
});

it("knows XML from JSON, and reads nothing from what isn't a feed", () => {
  expect(isXml(RSS)).toBe(true);
  expect(isXml('{"stories":[]}')).toBe(false);
  expect(rssStories("<html><body>hi</body></html>")).toEqual([]);
});
