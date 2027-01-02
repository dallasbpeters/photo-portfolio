import { expect, it } from "vitest";
import {
  boundsOf,
  clearGround,
} from "../../../../../boards/studio/covers/themes/cutOut";

const GROUND = [11, 65, 224];
const OBJECT = [247, 247, 242];

/** A picture from rows of letters: "." is ground, "#" is the object. */
const pictureOf = (rows: string[], ground = GROUND) => {
  const width = rows[0]?.length ?? 0;
  const data = new Uint8ClampedArray(
    rows
      .join("")
      .split("")
      .flatMap((c) => [...(c === "#" ? OBJECT : ground), 255])
  );
  return { data, height: rows.length, width };
};

const alphaOf = ({ data, width }: ReturnType<typeof pictureOf>) =>
  Array.from({ length: data.length / 4 / width }, (_, y) =>
    Array.from({ length: width }, (_x, x) =>
      data[(y * width + x) * 4 + 3] ? "#" : "."
    ).join("")
  );

it("clears the ground around an object, and not what it encloses", () => {
  const picture = pictureOf([
    ".......",
    ".#####.",
    ".#...#.",
    ".#####.",
    ".......",
  ]);
  expect(clearGround(picture)).toBe(true);
  expect(alphaOf(picture)).toEqual([
    ".......",
    ".#####.",
    ".#####.",
    ".#####.",
    ".......",
  ]);
  expect(boundsOf(picture)).toEqual({ h: 3, w: 5, x: 1, y: 1 });
});

it("clears what shows between the lines of a drawing in one color", () => {
  const rows = [".......", ".#####.", ".#...#.", ".#####.", "......."];
  const outside = pictureOf(rows);
  clearGround(outside);
  expect(alphaOf(outside)[2]).toBe(".#####.");
  const inside = pictureOf(rows);
  expect(clearGround(inside, true)).toBe(true);
  expect(alphaOf(inside)).toEqual(rows);
});

it("leaves a picture with no plain ground as it is", () => {
  const picture = pictureOf(["#.#.#", ".....", "#.#.#", ".#.#.", "#.#.#"]);
  expect(clearGround(picture)).toBe(false);
  expect(alphaOf(picture).join("")).not.toContain(".");
});
