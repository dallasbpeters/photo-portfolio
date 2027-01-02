import { describe, expect, it } from "vitest";
import {
  buildCover,
  COVER_THEMES,
} from "../../../../../boards/studio/covers/themes/coverThemes";
import type { ThemeAsk } from "../../../../../boards/studio/covers/themes/themeSheet";
import {
  bleed,
  stageOf,
} from "../../../../../boards/studio/covers/themes/themeStage";
import { AD_SIZES, type AdSize } from "../../../../../config/adLayout";
import { COVER_TEMPLATES } from "../../../../../config/coverTemplates";
import type { BoardItem } from "../../../../../types";

const WIDE = 0.53;
const PAD = 4;
const PRINTED = 27;
/** The lists' sizes, and the print sizes only Covers has. */
const EVERY_SIZE: readonly AdSize[] = [
  ...AD_SIZES,
  ...COVER_TEMPLATES.filter(({ kind }) => kind === "print"),
];

const ask = (
  { group, h, safe, w }: AdSize,
  image: string | null
): ThemeAsk => ({
  colors: {
    accent: "#e3c51f",
    ground: "#2c312b",
    main: "#0b41e0",
    second: "#00ab8c",
  },
  drawing: 0,
  faces: { body: "g:Geist", headline: "g:Literata", mono: "g:Space Mono" },
  frame: { height: h, width: w },
  image,
  ink: "#080807",
  least: group === "Print" ? PRINTED : 0,
  logo: {
    dark: { aspect: 3.6, url: "https://x.test/dark.svg" },
    light: { aspect: 3.6, url: "https://x.test/light.svg" },
  },
  measure: (line, face) => line.length * (WIDE + face.tracking),
  name: "viaskai",
  paper: "#f7f7f2",
  safe,
  tone: 0,
  words: {
    body: "Our tools gather, sort and draft. The judgment stays with the people who will put their name to the work.",
    headline: "The decision is in, and it's three pages of comments",
    label: "Answer Questions",
  },
});

interface Ink {
  bottom: number;
  left: number;
  right: number;
  size: number;
  top: number;
}

/** Where the words of a layer really are, inside its box. */
const inkOf = (item: BoardItem): Ink => {
  if (item.kind !== "text") {
    return {
      bottom: item.y + item.height,
      left: item.x,
      right: item.x + item.width,
      size: item.height,
      top: item.y,
    };
  }
  const lines = (item.body ?? "").split("\n");
  const size = item.fontSize ?? 0;
  const tracking = item.textStyle?.letterSpacing ?? 0;
  const width =
    Math.max(...lines.map((line) => line.length * (WIDE + tracking))) * size;
  const over = item.width - width;
  const start = { center: over / 2, left: PAD, right: over - PAD };
  const left = item.x + start[item.textStyle?.align ?? "left"];
  return {
    bottom:
      item.y + PAD + lines.length * size * (item.textStyle?.lineHeight ?? 1),
    left,
    right: left + width,
    size,
    top: item.y + PAD,
  };
};

const isWords = (item: BoardItem) => item.kind === "text" && !item.rotation;
const isLogo = (item: BoardItem) =>
  item.kind === "reference" && item.imageUrl?.endsWith(".svg");

const over = (a: Ink, b: Ink) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) >
    Math.min(a.size, b.size) * 0.2;

const PICTURE = "https://x.test/picture.png";
const CASES = COVER_THEMES.flatMap((theme) => [
  { image: null, name: theme.name, theme },
  { image: PICTURE, name: `${theme.name}, with a picture`, theme },
]);

describe("holds its words at every social and print size", () => {
  for (const { image, name, theme } of CASES) {
    it(name, () => {
      const wrong: string[] = [];
      for (const size of EVERY_SIZE) {
        for (const layout of theme.layouts) {
          const at = `${layout.id} at ${size.id}`;
          const safe = size.safe?.inset;
          const inks = buildCover(theme, layout, ask(size, image))
            .filter((item) => isWords(item) || isLogo(item))
            .map(inkOf);
          for (const [i, ink] of inks.entries()) {
            if (
              ink.left < (safe?.left ?? 0) - 3 ||
              ink.top < (safe?.top ?? 0) - 3 ||
              ink.right > size.w - (safe?.right ?? 0) + 3 ||
              ink.bottom > size.h - (safe?.bottom ?? 0) + ink.size * 0.25
            ) {
              wrong.push(`${at}: words outside the safe area`);
            }
            if (inks.slice(i + 1).some((other) => over(ink, other))) {
              wrong.push(`${at}: words over words`);
            }
          }
        }
      }
      expect(wrong).toEqual([]);
    });
  }
});

it("takes what is on the stage's edge on to the frame's, and nothing else", () => {
  const stage = stageOf(
    { height: 1920, width: 1080 },
    {
      inset: { bottom: 672, left: 65, right: 65, top: 269 },
      note: "Profile, caption and buttons",
    }
  );
  const whole = { height: stage.height, width: stage.width, x: 0, y: 0 };
  const drawn = bleed(whole, stage);
  expect([drawn.width, drawn.height]).toEqual([1080, 1920]);
  const inside = { height: 100, width: 100, x: 200, y: 200 };
  expect(bleed(inside, stage)).toEqual(inside);
  expect(bleed(drawn, stage)).toEqual(drawn);
});
