import { describe, expect, it } from "vitest";
import { lookOf } from "../../scripts/docs-framer-shots-frame.mjs";
import {
  needsShot,
  shotSrc,
  shotsText,
  withShot,
} from "../../scripts/docs-framer-shots-pages.mjs";

const PAGE = `---
title: "Button"
---

<Note>The nightly sync added this page, so it has the code but no picture or write-up yet.</Note>

## Variants

Words.
`;

describe("withShot", () => {
  it("puts the picture over the first heading and fixes the note", () => {
    const page = withShot(PAGE, "button");
    expect(page).toContain('src="/images/framer/button.webp"');
    expect(page.indexOf("## See it")).toBeLessThan(page.indexOf("## Variants"));
    expect(page).toContain("the code but no write-up yet");
    expect(withShot(page, "button")).toBe(page);
  });

  it("replaces a picture pasted into the page and keeps its caption", () => {
    const page =
      '## See it\n\n<Frame caption="Mine.">\n  <img src="data:image/jpeg;base64,AAAA" alt="A" />\n</Frame>\n';
    expect(withShot(page, "sky")).toBe(
      page.replace("data:image/jpeg;base64,AAAA", shotSrc("sky"))
    );
  });
});

describe("needsShot", () => {
  const shown = withShot(PAGE, "button");
  const base = { hasFile: true, mark: "b", page: shown, slug: "button" };

  it("takes a first picture, and another when the component changed", () => {
    expect(needsShot({ ...base, page: PAGE, taken: {} })).toBe(true);
    expect(needsShot({ ...base, taken: { button: "a" } })).toBe(true);
    expect(needsShot({ ...base, taken: { button: "b" } })).toBe(false);
  });

  it("leaves a page whose picture was swapped by hand", () => {
    expect(needsShot({ ...base, page: PAGE, taken: { button: "a" } })).toBe(
      false
    );
  });
});

describe("lookOf", () => {
  it("tells light words on nothing from a solid block", () => {
    const words = lookOf([255, 255, 255, 255, 0, 0, 0, 0]);
    expect(words.brightness).toBeCloseTo(255);
    expect(words.isSolid).toBe(false);
    expect(lookOf([0, 0, 0, 255]).isSolid).toBe(true);
    expect(lookOf([0, 0, 0, 0]).isEmpty).toBe(true);
  });
});

it("keeps the taken list in order", () => {
  const text = shotsText({ taken: { a: "2", b: "1" }, targets: {} });
  expect(Object.keys(JSON.parse(text).taken)).toEqual(["a", "b"]);
});
