import { describe, expect, it } from "vitest";
import {
  iconFromSvg,
  iconNameFrom,
  withIcons,
} from "../../config/kitIconImport.js";
import type { KitIconSet } from "../../config/kitIcons.js";

const LINE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" stroke-width="1.75" stroke-linecap="square" stroke-linejoin="miter">
  <g><path d="M4 12h16"/><path d="m14 6 6 6-6 6"/></g>
  <circle cx="4" cy="12" r="1.5" stroke="#e4572e"/>
</svg>`;

const EMPTY: KitIconSet = {
  cap: "round",
  grid: 24,
  icons: [],
  join: "round",
  label: "",
  rules: "",
  stroke: 1.5,
};

describe("iconNameFrom", () => {
  it("makes a file name into an icon name", () => {
    expect(iconNameFrom("Arrow Right.svg")).toBe("arrow-right");
    expect(iconNameFrom("__.svg")).toBe("icon");
  });
});

describe("iconFromSvg", () => {
  it("keeps shapes, opens groups and marks the second color as accent", () => {
    const { drawing, icon, skipped } = iconFromSvg(LINE, "Arrow.svg", "Nav");
    expect(skipped).toEqual([]);
    expect(drawing).toEqual({
      cap: "square",
      grid: 24,
      join: "miter",
      stroke: 1.75,
    });
    expect(icon?.name).toBe("arrow");
    expect(icon?.group).toBe("Nav");
    expect(icon?.parts.map((part) => part.tag)).toEqual([
      "path",
      "path",
      "circle",
    ]);
    expect(icon?.accent).toEqual([2]);
    expect(icon?.color).toBe("#e4572e");
  });

  it("treats a fill with no stroke as a filled part", () => {
    const { icon } = iconFromSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="10" y="10" width="4" height="4"/></svg>`,
      "dot",
      ""
    );
    expect(icon?.parts[0]?.filled).toBe(true);
    expect(icon?.group).toBe("Icons");
  });

  it("leaves out what the kit can't keep, and says so", () => {
    const { icon, skipped } = iconFromSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="black"><path transform="rotate(45)" d="M0 0h4"/><text>A</text><line x1="0" y1="0" x2="4" y2="4"/></svg>`,
      "mixed",
      "Icons"
    );
    expect(icon?.parts).toHaveLength(1);
    expect(skipped).toEqual(["shapes moved with a transform", "text elements"]);
  });

  it("refuses a file that isn't an SVG", () => {
    expect(iconFromSvg("<html></html>", "x", "Icons").icon).toBeNull();
    expect(iconFromSvg("not markup", "x", "Icons").icon).toBeNull();
  });
});

describe("withIcons", () => {
  it("takes the first file's drawing rules into an empty set", () => {
    const { drawing, icon } = iconFromSvg(LINE, "arrow", "Nav");
    const set = withIcons(EMPTY, icon ? [icon] : [], drawing);
    expect(set.cap).toBe("square");
    expect(set.stroke).toBe(1.75);
    expect(set.icons).toHaveLength(1);
  });

  it("replaces an icon with the same name and appends new ones", () => {
    const { icon } = iconFromSvg(LINE, "arrow", "Nav");
    if (!icon) {
      throw new Error("expected an icon");
    }
    const start = withIcons(EMPTY, [icon], {});
    const next = withIcons(
      start,
      [
        { ...icon, group: "Moved" },
        { ...icon, name: "arrow-2" },
      ],
      { cap: "butt" }
    );
    expect(next.icons.map((i) => `${i.name}:${i.group}`)).toEqual([
      "arrow:Moved",
      "arrow-2:Nav",
    ]);
    expect(next.cap).toBe("round");
  });
});
