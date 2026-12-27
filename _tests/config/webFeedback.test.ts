import { describe, expect, it } from "vitest";
import {
  cleanDraft,
  cleanOrigins,
  isFramerHost,
  isFramerPage,
  isProjectKey,
  newProjectKey,
  pageKey,
} from "../../config/webFeedback";

describe("website feedback rules", () => {
  it("keys a page by its address without query, hash or end slash", () => {
    expect(pageKey("https://acme.com/about/?a=1#top")).toBe(
      "https://acme.com/about"
    );
    expect(pageKey("https://acme.com/")).toBe("https://acme.com/");
    expect(pageKey("javascript:alert(1)")).toBeNull();
  });

  it("turns typed addresses into origins, without repeats", () => {
    expect(
      cleanOrigins(
        "acme.com\nhttps://acme.com/x, http://localhost:3000 ftp://files.acme.com"
      )
    ).toEqual(["https://acme.com", "http://localhost:3000"]);
  });

  it("knows Framer's hosts and pages", () => {
    expect(isFramerHost("https://acme.framer.website")).toBe(true);
    expect(isFramerHost("https://acme.com")).toBe(false);
    expect(
      isFramerPage('<meta name="generator" content="Framer 4b2c1d">')
    ).toBe(true);
    expect(isFramerPage('<meta name="generator" content="Webflow">')).toBe(
      false
    );
  });

  it("makes keys it accepts", () => {
    const key = newProjectKey((n) => new Uint8Array(n).fill(7));
    expect(isProjectKey(key)).toBe(true);
    expect(isProjectKey("fb_short")).toBe(false);
  });

  it("checks a comment and drops what isn't allowed", () => {
    const draft = cleanDraft({
      body: "  Make this bigger ",
      kind: "nonsense",
      screenshot: "data:text/html;base64,AAAA",
      url: "https://acme.com/?x",
      view: { docX: 2, docY: 10, height: 800, scrollY: 0, width: 1200 },
      x: 0.5,
      y: 9,
    });
    expect(draft).toMatchObject({
      body: "Make this bigger",
      kind: "suggestion",
      screenshot: null,
      url: "https://acme.com/",
      view: null,
      x: 0.5,
      y: null,
    });
    expect(cleanDraft({ body: " ", url: "https://acme.com" })).toBe(
      "Write a comment first"
    );
  });
});
