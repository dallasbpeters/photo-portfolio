import { describe, expect, it } from "vitest";
import { changedLogos } from "../../../api/_lib/replaceLogoUrl.js";
import type { LogoEntry } from "../../../config/brandKit.js";
import { withLogoUrls } from "../../../config/logoChanges.js";

/**
 * A kit save that gives a logo a new file is an update to that logo, so its
 * new file must reach every copy of the old one across the site.
 */

const logo = (label: string, url: string, componentId?: string): LogoEntry => ({
  clearSpace: 0.25,
  label,
  minWidth: 80,
  rules: "",
  url,
  ...(componentId ? { componentId } : {}),
});

describe("which logos a save updated", () => {
  it("pairs a logo by its name when its file changes", () => {
    expect(
      changedLogos(
        [
          logo("Logo on light", "https://b/a.svg"),
          logo("Avatar", "https://b/x.svg"),
        ],
        [
          logo("Logo on light", "https://b/b.svg"),
          logo("Avatar", "https://b/x.svg"),
        ]
      )
    ).toEqual([["https://b/a.svg", "https://b/b.svg"]]);
  });

  it("pairs by linked component even when renamed", () => {
    expect(
      changedLogos(
        [logo("Old name", "https://b/a.svg", "c1")],
        [logo("New name", "https://b/b.svg", "c1")]
      )
    ).toEqual([["https://b/a.svg", "https://b/b.svg"]]);
  });

  it("leaves a new logo, a removed one, and a file still in use alone", () => {
    expect(
      changedLogos(
        [logo("A", "https://b/a.svg")],
        [logo("B", "https://b/b.svg")]
      )
    ).toEqual([]);
    expect(
      changedLogos(
        [logo("A", "https://b/a.svg")],
        [logo("A", "https://b/b.svg"), logo("A copy", "https://b/a.svg")]
      )
    ).toEqual([]);
  });

  it("can't tell which of two same-named logos changed, so changes neither", () => {
    expect(
      changedLogos(
        [logo("Logo", "https://b/a.svg"), logo("Logo", "https://b/c.svg")],
        [logo("Logo", "https://b/b.svg"), logo("Logo", "https://b/c.svg")]
      )
    ).toEqual([]);
  });
});

describe("an open canvas's items", () => {
  it("take the new file wherever the old one sat, and are kept as they were otherwise", () => {
    const item = {
      config: {
        props: { a1: "https://b/a.svg" },
        studio: { image: "https://b/a.svg" },
      },
      id: "i1",
    };
    expect(
      withLogoUrls(item, [["https://b/a.svg", "https://b/b.svg"]])
    ).toEqual({
      config: {
        props: { a1: "https://b/b.svg" },
        studio: { image: "https://b/b.svg" },
      },
      id: "i1",
    });
    const other = { id: "i2", imageUrl: "https://b/z.png" };
    expect(withLogoUrls(other, [["https://b/a.svg", "https://b/b.svg"]])).toBe(
      other
    );
  });
});
