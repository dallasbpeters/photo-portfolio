import { beforeEach, expect, it } from "vitest";
import {
  addCover,
  type MadeCover,
  madeCovers,
  replaceCover,
} from "../../../../boards/studio/covers/madeCovers";
import type { BoardItem } from "../../../../types";

const LAYER = 600_000;

const cover = (n: number, edited?: BoardItem[]): MadeCover => ({
  asked: `Cover ${n}`,
  design: {
    drawing: 0,
    image: null,
    layout: "drawing",
    text: "@headline One",
    theme: "plain",
    tone: 0,
    words: { body: "", headline: "One", label: "" },
    ...(edited ? { edited } : {}),
  },
  height: 1440,
  prompt: "",
  scene: "",
  url: `https://x.test/${n}.png`,
  width: 2560,
});

beforeEach(() => localStorage.clear());

it("puts an edited cover where the old one was", () => {
  for (const n of [1, 2, 3]) {
    addCover(cover(n));
  }
  replaceCover("https://x.test/2.png", cover(9));
  expect(madeCovers().map((c) => c.asked)).toEqual([
    "Cover 3",
    "Cover 9",
    "Cover 1",
  ]);
});

it("keeps every cover when large edits fill the browser's store", () => {
  const large = [{ body: "x".repeat(LAYER) } as BoardItem];
  for (let n = 0; n < 12; n += 1) {
    addCover(cover(n, large));
  }
  const kept = madeCovers();
  expect(kept).toHaveLength(12);
  expect(kept[0]?.design?.edited).toHaveLength(1);
  expect(kept.at(-1)?.design?.edited).toBeUndefined();
});
