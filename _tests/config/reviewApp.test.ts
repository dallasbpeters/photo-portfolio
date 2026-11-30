import { describe, expect, it } from "vitest";
import { DEFAULT_REVIEW_DOC, sanitizeReviewDoc } from "../../config/review.js";
import {
  cleanAppUrl,
  cleanReviewApp,
  reviewAppChoices,
  reviewAppOf,
} from "../../config/reviewApp.js";

describe("cleanAppUrl", () => {
  it("keeps https and local http addresses", () => {
    expect(cleanAppUrl(" https://demo.example.com/app ")).toBe(
      "https://demo.example.com/app"
    );
    expect(cleanAppUrl("http://localhost:5173")).toBe("http://localhost:5173/");
    expect(cleanAppUrl("http://127.0.0.1:4000/x")).toBe(
      "http://127.0.0.1:4000/x"
    );
  });

  it("refuses anything else", () => {
    for (const bad of [
      "http://demo.example.com",
      "javascript:alert(1)",
      "data:text/html,hi",
      "https://user:pw@demo.example.com",
      "demo.example.com",
      "",
      42,
      `https://example.com/${"a".repeat(2100)}`,
    ]) {
      expect(cleanAppUrl(bad), String(bad)).toBeNull();
    }
  });
});

describe("cleanReviewApp", () => {
  it("keeps a known height and a trimmed title", () => {
    expect(
      cleanReviewApp({
        height: 800,
        title: "  Demo  ",
        url: "https://demo.example.com",
      })
    ).toEqual({ height: 800, title: "Demo", url: "https://demo.example.com/" });
  });

  it("drops unknown heights, empty titles and unusable apps", () => {
    expect(
      cleanReviewApp({ height: 9999, title: "", url: "https://a.example" })
    ).toEqual({ url: "https://a.example/" });
    expect(cleanReviewApp({ url: "ftp://a.example" })).toBeUndefined();
    expect(cleanReviewApp("https://a.example")).toBeUndefined();
    expect(cleanReviewApp(null)).toBeUndefined();
  });

  it("travels through sanitizeReviewDoc", () => {
    const doc = sanitizeReviewDoc({
      ...DEFAULT_REVIEW_DOC,
      app: { title: "x".repeat(500), url: "https://demo.example.com" },
    });
    expect(doc.app?.url).toBe("https://demo.example.com/");
    expect(doc.app?.title).toHaveLength(120);
    expect(
      "app" in
        sanitizeReviewDoc({ ...DEFAULT_REVIEW_DOC, app: { url: "http://x" } })
    ).toBe(false);
  });
});

describe("reviewAppOf", () => {
  const review = (slug: string, app?: { url: string }) => ({
    doc: { app },
    slug,
  });

  it("prefers the review's own app", () => {
    expect(
      reviewAppOf(
        review("pretext", { url: "https://own.example/" }),
        "dallas-images"
      )
    ).toEqual({ url: "https://own.example/" });
  });

  it("keeps the Pretext review's app on its own site only", () => {
    expect(reviewAppOf(review("pretext"), "dallas-images")?.url).toBe(
      "https://pretext.dallaspeters.com"
    );
    expect(reviewAppOf(review("pretext"), "addison")).toBeUndefined();
    expect(reviewAppOf(review("other"), "dallas-images")).toBeUndefined();
  });
});

describe("reviewAppChoices", () => {
  it("offers the known apps, then each captured site once", () => {
    const choices = reviewAppChoices([
      "https://client.example.com/",
      "https://client.example.com/",
      "https://client.example.com/pricing",
      "ftp://nope.example.com",
      "",
    ]);
    expect(choices.map((c) => c.label)).toEqual([
      "Pretext interactive study workspace",
      "client.example.com",
      "client.example.com/pricing",
    ]);
  });
});
