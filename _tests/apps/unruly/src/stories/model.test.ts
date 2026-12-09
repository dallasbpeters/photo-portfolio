import { describe, expect, it } from "vitest";
import {
  decodeEntities,
  storiesFrom,
  storyFrom,
} from "../../../../../apps/unruly/src/stories/model";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Any feed's stories, read into one shape: the app needs no change per source. */

it("reads a feed's own field names", () => {
  const story = storyFrom({
    category: "Robotics",
    description: "<p>A new <b>hand</b>.</p>",
    headline: "Atlas gets a hand",
    link: "https://example.com/atlas",
    sources: [
      "https://news.example.com/a",
      { name: "Lab report", url: "notaurl" },
    ],
    stamp: "Company press release",
    ts: 1_765_000_000,
  });
  expect(story).toMatchObject({
    id: "atlas-gets-a-hand",
    sources: [
      { name: "news.example.com", url: "https://news.example.com/a" },
      { name: "Lab report", url: null },
    ],
    summary: "A new hand .",
    title: "Atlas gets a hand",
    topic: "Robotics",
    trust: "Vendor claim",
    url: "https://example.com/atlas",
  });
  expect(story?.publishedAt).toMatch(DAY);
});

it("drops what isn't safe or isn't a story", () => {
  expect(storyFrom({ summary: "No title" })).toBeNull();
  expect(storyFrom({ title: "T", url: "javascript:alert(1)" })?.url).toBeNull();
  expect(storyFrom({ pile: "read DEEPLY", title: "T" })?.pile).toBe(
    "Read deeply"
  );
});

it("finds the list wherever the feed put it, once per story", () => {
  const one = { id: "1", title: "One" };
  expect(storiesFrom([one, one]).length).toBe(1);
  expect(storiesFrom({ stories: [one] }).length).toBe(1);
  expect(storiesFrom({ data: [one, { id: "2", title: "Two" }] }).length).toBe(
    2
  );
  expect(storiesFrom({ nothing: true })).toEqual([]);
});

it("reads an article as the intel bot sends it", () => {
  const story = storyFrom({
    id: "a1",
    published: "2026-12-07T09:00:00+00:00",
    source_name: "arXiv Robotics",
    source_tier: 1,
    summary: "A new gripper.",
    title: "Grippers, again",
    url: "https://arxiv.org/abs/1",
  });
  expect(story?.sources).toEqual([
    { name: "arXiv Robotics", url: "https://arxiv.org/abs/1" },
  ]);
  // Not taken from the source's name: the agent assesses trust itself.
  expect(story?.trust).toBeNull();
  expect(story?.publishedAt).toBe("2026-12-07");
});

it("reads the intel bot's briefing: its pattern, and items in their piles", () => {
  const [pattern, item] = storiesFrom({
    stories: [
      {
        id: "pattern-ai-transformation-2026-12-07",
        kind: "pattern",
        pattern: true,
        published: "2026-12-07",
        summary: "Factories now buy uptime. Speed is table stakes.",
        title: "Factories now buy uptime.",
        topic: "AI Transformation",
      },
      {
        id: "abc",
        pile: "READ DEEPLY",
        published: "2026-12-07",
        sources: [
          { name: "IEEE Spectrum", url: "https://spectrum.ieee.org/x" },
        ],
        summary: "Buyers ask about uptime first.",
        title: "Uptime is the spec",
        topic: "AI Transformation",
        url: "https://spectrum.ieee.org/x",
      },
    ],
  });
  expect(pattern?.pattern).toBe(true);
  expect(item?.pile).toBe("Read deeply");
  expect(item?.sources[0]?.name).toBe("IEEE Spectrum");
  expect(item?.topic).toBe("AI Transformation");
});

it("keeps the bot's draft with its paragraphs, and offers it first", async () => {
  const { anglesFor, firstDraft } = await import(
    "../../../../../apps/unruly/src/drafts/angles"
  );
  const story = storyFrom({
    draft:
      "Cobots are normal now.\r\n\r\n\r\nHere is what changed on our floor.",
    id: "s1",
    title: "Cobots moved from novelty to normal",
  });
  expect(story?.draft).toBe(
    "Cobots are normal now.\n\nHere is what changed on our floor."
  );
  if (!story) {
    throw new Error("no story");
  }
  expect(anglesFor(story)[0]?.id).toBe("bot");
  expect(firstDraft(story, "bot")).toBe(story.draft);
  const plain = storyFrom({ id: "s2", title: "No draft here" });
  expect(plain?.draft).toBeUndefined();
  expect(anglesFor(plain).map((a) => a.id)).toEqual(["seen", "push", "simple"]);
});

it("turns HTML codes in a story's words back into characters", () => {
  expect(decodeEntities("A designer&#8217;s take")).toBe("A designer’s take");
  expect(decodeEntities("A designer&amp;#8217;s take")).toBe(
    "A designer’s take"
  );
  expect(decodeEntities("Q&amp;A &mdash; &#x2014; &bogus;")).toBe(
    "Q&A — — &bogus;"
  );
});

describe("commentary", () => {
  it("reads a briefing's commentary, its paragraphs kept", () => {
    const story = storyFrom({
      commentary: "First thought.\r\n\r\n\r\nSecond &amp; last.",
      id: "a1",
      title: "A story",
    });
    expect(story?.commentary).toBe("First thought.\n\nSecond & last.");
  });

  it("takes the other names a briefing may use", () => {
    expect(
      storyFrom({ editorial: "Worth a look.", title: "T" })?.commentary
    ).toBe("Worth a look.");
  });

  it("leaves it out when there is none", () => {
    expect(storyFrom({ title: "T" })).not.toHaveProperty("commentary");
  });
});

describe("intel agent fields", () => {
  it("says a story nobody assessed is not assessed", () => {
    expect(storyFrom({ title: "T" })?.trust).toBeNull();
    expect(storyFrom({ title: "T", trust: "" })?.trust).toBeNull();
    expect(storyFrom({ title: "T", trust: "Not assessed" })?.trust).toBeNull();
  });

  it("never takes trust from the source's name or tier", () => {
    const story = storyFrom({
      source_name: "Example Labs",
      source_tier: "tier-1",
      title: "T",
    });
    expect(story?.trust).toBeNull();
  });

  it("keeps a trust the sender states", () => {
    expect(storyFrom({ title: "T", trust: "Vendor claim" })?.trust).toBe(
      "Vendor claim"
    );
  });

  it("reads a pattern sent on its own, its words as its title", () => {
    const story = storyFrom({
      id: "pattern-2026-12-08",
      pattern_text: "Every bank this week is quietly hiring for stablecoins.",
    });
    expect(story?.pattern).toBe(true);
    expect(story?.title).toBe(
      "Every bank this week is quietly hiring for stablecoins."
    );
    expect(story?.patternText).toBe(story?.title);
  });

  it("shows the domains as the topic when there is no topic", () => {
    expect(
      storyFrom({ domain_ids: ["fintech", "payments"], title: "T" })?.topic
    ).toBe("fintech, payments");
    expect(
      storyFrom({ domain_ids: ["fintech"], title: "T", topic: "Banking" })
        ?.topic
    ).toBe("Banking");
  });
});
