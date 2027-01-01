import { expect, it } from "vitest";
import {
  askedAt,
  isNamedIn,
  type NamedReference,
  nameBefore,
  nameFor,
  piecesOf,
  putName,
  withoutName,
  wordsToSend,
} from "../../../../boards/studio/covers/mentions";

const cube: NamedReference = {
  name: "Cube",
  url: "https://a.example.com/cube.png",
  use: "subject",
};
const puzzle: NamedReference = {
  name: "Cube puzzle",
  url: "https://a.example.com/puzzle.png",
  use: "style",
};
const WORDS = "a robot holds the \u2003@Cube on a desk";

it("looks for a picture from an @ that starts a word, and no other", () => {
  expect(askedAt("a robot and @cu", 15)).toEqual({ from: 12, words: "cu" });
  expect(askedAt("@", 1)).toEqual({ from: 0, words: "" });
  expect(askedAt("write to me@home", 16)).toBeNull();
  // A name already put in is not asked for again.
  expect(askedAt("the \u2003@Cube", 10)).toBeNull();
});

it("puts a name in place of what was typed, with the caret after it", () => {
  const put = putName("a robot and @cu today", 12, 15, "Cube");
  expect(put.text).toBe("a robot and \u2003@Cube today");
  expect(put.text.slice(put.caret)).toBe(" today");
});

it("cuts the words at each name, the longer name first", () => {
  const text = "\u2003@Cube puzzle by a \u2003@Cube";
  expect(piecesOf(text, [cube, puzzle])).toEqual([
    { picture: puzzle.url, text: "\u2003@Cube puzzle" },
    { text: " by a " },
    { picture: cube.url, text: "\u2003@Cube" },
  ]);
  expect(
    piecesOf(text, [cube, puzzle])
      .map((p) => p.text)
      .join("")
  ).toBe(text);
});

it("takes a whole name off at once", () => {
  const caret = WORDS.indexOf(" on a desk");
  expect(nameBefore(WORDS, caret, [puzzle, cube])).toBe(cube);
  expect(nameBefore(WORDS, caret - 1, [cube])).toBeUndefined();
  const left = withoutName(WORDS, cube);
  expect(left).toBe("a robot holds the on a desk");
  expect(isNamedIn(left, cube)).toBe(false);
  // Another name right after it keeps the space its picture is drawn in.
  const two = "\u2003@Cube \u2003@Cube puzzle";
  expect(isNamedIn(withoutName(two, { ...cube }), puzzle)).toBe(true);
});

it("names a picture by its title, or by where it is from", () => {
  expect(nameFor("toy-cube_02.PNG", "Made here 1", [])).toBe("toy cube 02");
  expect(nameFor(null, "Made here 1", [])).toBe("Made here 1");
  expect(nameFor("3f2a9c1e-77aa-4b2c.png", "Shots 4", [])).toBe("Shots 4");
  expect(nameFor("Cube", "Shots 4", [cube])).toBe("Cube 2");
});

it("tells the model which picture each name is, as they are sent", () => {
  expect(wordsToSend(WORDS, [puzzle, cube], [cube, puzzle])).toBe(
    "a robot holds the Cube (attached picture 1) on a desk"
  );
  // A model that takes none of them still reads a sentence.
  expect(wordsToSend(WORDS, [cube], [])).toBe(
    "a robot holds the Cube on a desk"
  );
});
