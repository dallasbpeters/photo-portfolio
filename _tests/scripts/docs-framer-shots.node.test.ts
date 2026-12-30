import { describe, expect, it } from "vitest";
import { findPart } from "../../scripts/docs-framer-shots-find.mjs";
import { lookOf } from "../../scripts/docs-framer-shots-frame.mjs";
import {
  needsShot,
  shotSrc,
  shotsText,
  withShot,
} from "../../scripts/docs-framer-shots-pages.mjs";
import { isOnPage, usesOf } from "../../scripts/docs-framer-shots-uses.mjs";

const PLACED = /^## See it\n\n<Frame [^\n]+\n.+\n<\/Frame>\n\nWords\.\n$/;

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

it("puts a picture where a note said there was none", () => {
  const page =
    "## See it\n\n<Note>\n  This component isn't placed anywhere in the project yet.\n</Note>\n\nWords.\n";
  const next = withShot(page, "sky");
  expect(next).not.toContain("<Note>");
  expect(next).toMatch(PLACED);
});

describe("needsShot", () => {
  const shown = withShot(PAGE, "button");
  const base = { hasFile: true, mark: "b", page: shown, slug: "button" };

  it("takes a first picture, and another when the component changed", () => {
    expect(needsShot({ ...base, page: PAGE, taken: undefined })).toBe(true);
    expect(needsShot({ ...base, taken: { mark: "a", node: "n" } })).toBe(true);
    expect(needsShot({ ...base, taken: { mark: "b", node: "n" } })).toBe(false);
  });

  it("leaves a page whose picture was swapped by hand", () => {
    expect(
      needsShot({ ...base, page: PAGE, taken: { mark: "a", node: "n" } })
    ).toBe(false);
  });
});

describe("findPart", () => {
  const page = { data: new Uint8Array(400 * 600), height: 600, width: 400 };
  let seed = 1;
  for (let i = 0; i < page.data.length; i += 1) {
    seed = (seed * 48_271) % 2_147_483_647;
    page.data[i] = seed % 256;
  }
  const cut = (x: number, y: number, width: number, height: number) => {
    const data = new Uint8Array(width * height);
    for (let row = 0; row < height; row += 1) {
      const from = (y + row) * page.width + x;
      data.set(page.data.subarray(from, from + width), row * width);
    }
    return { data, height, width };
  };

  it("finds a part under the menu drawn over its own picture", () => {
    const part = cut(130, 210, 200, 300);
    part.data.fill(255, 0, 150 * part.width);
    expect(findPart(page, part)).toEqual({ x: 130, y: 210 });
  });

  it("says so when the part isn't on the page", () => {
    const part = cut(130, 210, 200, 300);
    part.data.reverse();
    expect(findPart(page, part)).toBeNull();
  });
});

describe("usesOf", () => {
  it("leaves out the component's own drawing of itself", () => {
    const use = (scope: string, rank: number) => ({
      node: { componentIdentifier: "local-module:canvasComponent/abc:default" },
      rank,
      scope,
    });
    const uses = [use("page", 0), use("abc", 3), use("other", 3)];
    expect(
      usesOf(uses, ["abc"]).map(({ scope }: { scope: string }) => scope)
    ).toEqual(["page", "other"]);
    expect(uses.filter(isOnPage)).toHaveLength(1);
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
