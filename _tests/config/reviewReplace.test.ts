import { describe, expect, it } from "vitest";
import { DEFAULT_REVIEW_DOC, type ReviewDoc } from "../../config/review.js";
import { replaceInReview } from "../../config/reviewReplace.js";

const para = (text: string) => ({
  content: [{ text, type: "text" }],
  type: "paragraph",
});

const rich = (...texts: string[]) => ({
  content: texts.map(para),
  type: "doc" as const,
});

const review = (): ReviewDoc => ({
  ...DEFAULT_REVIEW_DOC,
  auditSummary: JSON.stringify([para("We recommend a clearer header.")]),
  brief: "We recommend you look at the header.",
  closing: "Thanks. We recommend starting with the header.",
  intro: rich("Hello.", "We recommend reading this first."),
  screens: [
    {
      id: "home",
      image: null,
      marks: [],
      note: rich("Overall, we recommend less on this page."),
      pins: [
        {
          body: rich("We recommend a larger button. We recommend one color."),
          id: "p1",
          kind: "recommendation",
          title: "We recommend a bigger button",
          x: 0.1,
          y: 0.1,
        },
        {
          body: "Nothing to change here.",
          id: "p2",
          kind: "praise",
          title: "Works well",
          x: 0.2,
          y: 0.2,
        },
      ],
      sourceUrl: "https://we.recommend.test/",
      title: "Home",
      viewport: "desktop",
    },
    {
      id: "about",
      image: null,
      marks: [],
      note: "",
      pins: [],
      sourceUrl: "",
      title: "About",
      viewport: "desktop",
    },
  ],
  sections: [
    {
      body: rich("We recommend three changes."),
      id: "s1",
      recommendations: [
        { body: "We recommend this.", id: "r1", title: "First" },
      ],
      title: "What we recommend",
    },
  ],
  summary: rich("We recommend a clearer header."),
});

describe("replaceInReview", () => {
  it("replaces every instance in the written review", () => {
    const { count, doc } = replaceInReview(
      review(),
      "We recommend",
      "I recommend"
    );
    expect(count).toBe(10);
    const text = JSON.stringify({ ...doc, brief: "" });
    expect(text.toLowerCase()).not.toContain("we recommend");
    expect(doc.screens[0].pins[0].title).toBe("I recommend a bigger button");
    expect(doc.sections[0].title).toBe("What I recommend");
    expect(doc.closing).toBe("Thanks. I recommend starting with the header.");
  });

  it("leaves the client's brief and addresses alone", () => {
    const { doc } = replaceInReview(review(), "we.recommend", "x");
    expect(doc.screens[0].sourceUrl).toBe("https://we.recommend.test/");
    const again = replaceInReview(review(), "We recommend", "I recommend");
    expect(again.doc.brief).toBe("We recommend you look at the header.");
  });

  it("keeps the audit's copy of the findings in step", () => {
    const { doc } = replaceInReview(review(), "We recommend", "I recommend");
    expect(doc.auditSummary).toBe(
      JSON.stringify([para("I recommend a clearer header.")])
    );
  });

  it("matches case only when asked", () => {
    const loose = replaceInReview(review(), "we recommend", "I recommend");
    const strict = replaceInReview(
      review(),
      "we recommend",
      "I recommend",
      true
    );
    expect(loose.count).toBe(10);
    expect(strict.count).toBe(2);
  });

  it("returns the same objects where nothing matched", () => {
    const doc = review();
    expect(replaceInReview(doc, "nowhere", "x").doc).toBe(doc);
    expect(replaceInReview(doc, "", "x")).toEqual({ count: 0, doc });
    const next = replaceInReview(doc, "We recommend", "I recommend").doc;
    expect(next).not.toBe(doc);
    expect(next.screens[1]).toBe(doc.screens[1]);
    expect(next.screens[0].pins[1]).toBe(doc.screens[0].pins[1]);
  });

  it("treats the text as text, not a pattern", () => {
    const doc = { ...review(), closing: "Cost (est.) is $5." };
    const out = replaceInReview(doc, "(est.)", "$& about");
    expect(out.count).toBe(1);
    expect(out.doc.closing).toBe("Cost $& about is $5.");
  });
});
