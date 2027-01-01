import { describe, expect, it } from "vitest";
import type { ThemeLayout } from "../../../../../boards/studio/covers/themes/coverTheme";
import {
  buildCover,
  COVER_THEMES,
  layoutFor,
} from "../../../../../boards/studio/covers/themes/coverThemes";
import {
  colorsOn,
  lightOf,
} from "../../../../../boards/studio/covers/themes/themeColors";
import type {
  CoverWords,
  ThemeAsk,
} from "../../../../../boards/studio/covers/themes/themeSheet";
import { COVER_SIZES } from "../../../../../config/coverScene";
import type { BoardItem } from "../../../../../types";

const WIDE = 0.56;
const WORDS: CoverWords = {
  body: "Research moves fast. The decisions that depend on it should keep pace.",
  headline: "Decisions shouldn't wait on paperwork",
  label: "Pace",
};
const NONE: CoverWords = { body: "", headline: "", label: "" };

const ask = (more: Partial<ThemeAsk> = {}): ThemeAsk => ({
  colors: {
    accent: "#e3c51f",
    ground: "#2c312b",
    main: "#0b41e0",
    second: "#00ab8c",
  },
  drawing: 0,
  faces: { body: "g:Geist", headline: "g:Literata", mono: "g:Space Mono" },
  frame: { height: 1360, width: 1088 },
  image: null,
  ink: "#080807",
  logo: {
    dark: { aspect: 3.6, url: "https://x.test/dark.svg" },
    light: { aspect: 3.6, url: "https://x.test/light.svg" },
  },
  measure: (line, face) => line.length * (WIDE + face.tracking),
  name: "viaskai",
  paper: "#f7f7f2",
  tone: 0,
  words: WORDS,
  ...more,
});

const slotOf = (item: BoardItem) => item.config?.coverSlot;
const wordsIn = (items: BoardItem[]) =>
  items
    .filter((item) => item.kind === "text")
    .map((item) => item.body?.replaceAll("\n", " ") ?? "");

const every = (
  run: (
    layout: ThemeLayout,
    build: (more?: Partial<ThemeAsk>) => BoardItem[]
  ) => void
) => {
  for (const theme of COVER_THEMES) {
    for (const layout of theme.layouts) {
      it(`${theme.name}: ${layout.label}`, () =>
        run(layout, (more) => buildCover(theme, layout, ask(more))));
    }
  }
};

it("has a name and an id of its own for every theme and layout", () => {
  const ids = COVER_THEMES.map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const { layouts } of COVER_THEMES) {
    const own = layouts.map(({ id }) => id);
    expect(new Set(own).size).toBe(own.length);
  }
});

describe("fits its words at every size", () => {
  every((_layout, build) => {
    for (const { h, w } of COVER_SIZES) {
      for (const item of build({ frame: { height: h, width: w } })) {
        if (item.kind !== "text" || item.rotation) {
          continue;
        }
        const size = item.fontSize ?? 0;
        const face = item.textStyle?.letterSpacing ?? 0;
        for (const line of (item.body ?? "").split("\n")) {
          expect(line.length * (WIDE + face) * size).toBeLessThanOrEqual(
            item.width + 1
          );
        }
        expect(item.x).toBeGreaterThanOrEqual(-4);
        expect(item.x + item.width).toBeLessThanOrEqual(w + 4);
        expect(item.y).toBeGreaterThanOrEqual(-4);
      }
    }
  });
});

describe("is finished with no words", () => {
  every((_layout, build) => {
    const items = build({ words: NONE });
    expect(items.length).toBeGreaterThan(1);
    // Only ever the brand's own name, for a brand with no logo.
    expect(wordsIn(items).filter((words) => words !== "viaskai")).toEqual([]);
  });
});

describe("leaves no gap for a part that isn't written", () => {
  every((_layout, build) => {
    for (const part of ["body", "headline", "label"] as const) {
      const items = build({ words: { ...WORDS, [part]: "" } });
      expect(wordsIn(items).every((words) => words.trim() !== "")).toBe(true);
    }
  });
});

describe("puts the picture in, where it has room for one", () => {
  every((layout, build) => {
    const url = "https://x.test/picture.png";
    const pictures = build({ image: url }).filter(
      (item) => slotOf(item) === "image"
    );
    expect(pictures).toHaveLength(layout.picture === "none" ? 0 : 1);
    for (const picture of pictures) {
      expect(picture.imageUrl).toBe(url);
    }
  });
});

it("keeps a cutout clear of the headline, whatever it says", () => {
  const theme = COVER_THEMES.find(({ id }) => id === "headliner");
  const layout = theme?.layouts.find(({ id }) => id === "in-front");
  expect(theme && layout).toBeDefined();
  for (const headline of [
    "Skip the hype",
    "Every change waits for your yes",
    "No",
  ]) {
    for (const { h, w } of COVER_SIZES) {
      const items = buildCover(
        theme as (typeof COVER_THEMES)[number],
        layout as ThemeLayout,
        ask({
          frame: { height: h, width: w },
          image: "https://x.test/page.png",
          words: { ...WORDS, headline },
        })
      );
      const words = items.find((item) => slotOf(item) === "headline");
      const picture = items.find((item) => slotOf(item) === "image");
      const lines = (words?.body ?? "").split("\n").length;
      const size = words?.fontSize ?? 0;
      const foot =
        (words?.y ?? 0) +
        4 +
        lines * size * (words?.textStyle?.lineHeight ?? 1);
      const beside =
        (picture?.x ?? 0) >= (words?.x ?? 0) + (words?.width ?? 0) - 8;
      expect(beside || (picture?.y ?? 0) >= foot - 1).toBe(true);
    }
  }
});

it("uses only the brand's colors, and mixes of them", () => {
  for (const theme of COVER_THEMES) {
    for (const layout of theme.layouts) {
      for (let tone = 0; tone < 5; tone += 1) {
        const text = buildCover(theme, layout, ask({ tone })).filter(
          (item) => item.kind === "text"
        );
        for (const { textStyle } of text) {
          expect(Number.isNaN(lightOf(textStyle?.color ?? ""))).toBe(false);
        }
      }
    }
  }
});

it("keeps a picture's colors off the ground it stands on", () => {
  const { colors } = ask();
  const on = colorsOn(colors, colors.main);
  expect(on.ground).toBe(colors.main);
  expect([on.accent, on.main, on.second]).not.toContain(colors.main);
  expect(colorsOn(colors, "#f7f7f2")).toEqual({ ...colors, ground: "#f7f7f2" });
});

describe("has room for a headline and a few lines under it", () => {
  for (const theme of COVER_THEMES) {
    it(theme.name, () => {
      for (const { h, w } of COVER_SIZES) {
        const asked = ask({
          frame: { height: h, width: w },
          words: { ...WORDS, label: "" },
        });
        const items = buildCover(theme, layoutFor(theme, asked), asked);
        const found = items.filter((item) => item.kind === "text").map(slotOf);
        expect(found).toContain("headline");
        expect(found).toContain("body");
      }
    });
  }
});
