import { describe, expect, it } from "vitest";
import {
  asAddress,
  discoverFeeds,
  parseFeedly,
  parseSubstack,
  substackFeed,
  topicFeeds,
} from "../../../../../apps/unruly/src/lib/feedSearchParse";

describe("substackFeed", () => {
  it("uses the publication's own domain, or its subdomain", () => {
    expect(substackFeed({ subdomain: "linas" })).toBe(
      "https://linas.substack.com/feed"
    );
    expect(
      substackFeed({ custom_domain: "fintechiseasy.com", subdomain: "x" })
    ).toBe("https://fintechiseasy.com/feed");
    expect(substackFeed({ subdomain: "bad/../name" })).toBeNull();
  });
});

describe("parseSubstack", () => {
  it("collects each publication behind people and posts, once", () => {
    const body = {
      items: [
        {
          results: [
            {
              name: "The Fintech Update",
              primaryPublication: {
                hero_text: "The week's biggest fintech stories.",
                name: "The Fintech Update",
                subdomain: "thefintechupdate",
              },
            },
          ],
          type: "profileSearchResults",
        },
        {
          post: { title: "Year in review" },
          publication: {
            name: "Student of the Deal",
            subdomain: "studentofthedeal",
          },
          type: "post",
        },
        {
          publication: {
            name: "Student of the Deal",
            subdomain: "studentofthedeal",
          },
          type: "post",
        },
        { type: "comment" },
      ],
    };
    const hits = parseSubstack(body);
    expect(hits.map((h) => h.feed)).toEqual([
      "https://thefintechupdate.substack.com/feed",
      "https://studentofthedeal.substack.com/feed",
    ]);
    expect(hits[0]?.about).toBe("The week's biggest fintech stories.");
    expect(hits[0]?.source).toBe("substack");
  });

  it("reads nothing from an answer of another shape", () => {
    expect(parseSubstack({ results: [] })).toEqual([]);
    expect(parseSubstack(null)).toEqual([]);
  });
});

describe("parseFeedly", () => {
  it("takes the feed from feedId, over https", () => {
    const hits = parseFeedly({
      results: [
        {
          description: "Reporting on fintech",
          feedId: "feed/http://techcrunch.com/tag/fintech/feed/",
          subscribers: 2220,
          title: "Fintech – TechCrunch",
          website: "https://techcrunch.com",
        },
        { feedId: "topic/global.fintech", title: "Not a feed" },
      ],
    });
    expect(hits).toHaveLength(1);
    expect(hits[0]?.feed).toBe("https://techcrunch.com/tag/fintech/feed/");
    expect(hits[0]?.subscribers).toBe(2220);
  });
});

describe("topicFeeds", () => {
  it("makes a Google News and a Hacker News feed from the words", () => {
    const [news, hn] = topicFeeds("open banking");
    expect(news?.feed).toBe(
      "https://news.google.com/rss/search?q=open%20banking&hl=en-US&gl=US&ceid=US:en"
    );
    expect(hn?.feed).toBe(
      "https://hnrss.org/newest?q=open%20banking&points=10"
    );
    expect(topicFeeds("  ")).toEqual([]);
  });
});

describe("discoverFeeds", () => {
  it("finds the feeds a page names, as full addresses", () => {
    const html = `<html><head>
      <link rel="stylesheet" href="/a.css">
      <link rel="alternate" type="application/rss+xml" title="Main feed" href="/feed.xml">
      <link type='application/atom+xml' href='https://example.com/atom' rel='alternate'>
      <link rel="alternate" type="text/html" href="/fr/">
    </head></html>`;
    const hits = discoverFeeds(html, "https://example.com/blog/");
    expect(hits.map((h) => h.feed)).toEqual([
      "https://example.com/feed.xml",
      "https://example.com/atom",
    ]);
    expect(hits[0]?.name).toBe("Main feed");
    expect(hits[1]?.name).toBe("example.com");
  });
});

describe("asAddress", () => {
  it("treats a dotted word as an address, and words as words", () => {
    expect(asAddress("example.com")).toBe("https://example.com/");
    expect(asAddress("https://a.substack.com/p/x")).toBe(
      "https://a.substack.com/p/x"
    );
    expect(asAddress("fintech")).toBeNull();
    expect(asAddress("open banking")).toBeNull();
  });
});
