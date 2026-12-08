import { expect, it } from "vitest";
import { boardSvgsOf } from "../../../../src/boards/studio/boardSvgs";

it("lists uploaded and drawn SVGs on the board, and nothing else", () => {
  const drawn = "data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C%2Fsvg%3E";
  const svgs = boardSvgsOf([
    "https://x.test/mark-abcdefghijklmnopqrstuv.svg",
    "https://x.test/photo.jpg",
    drawn,
    drawn,
  ]);
  expect(svgs).toEqual([
    { label: "mark", url: "https://x.test/mark-abcdefghijklmnopqrstuv.svg" },
    { label: "Board SVG 2", url: drawn },
  ]);
});

it("leaves out the addresses it is told to skip", () => {
  expect(
    boardSvgsOf(["https://x.test/a.svg"], ["https://x.test/a.svg"])
  ).toEqual([]);
});
