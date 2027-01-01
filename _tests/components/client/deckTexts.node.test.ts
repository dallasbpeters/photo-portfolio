import { expect, it } from "vitest";
import {
  linesOf,
  movedText,
  newDeckText,
  withTexts,
} from "../../../components/client/deckTexts";
import type { BoardItem } from "../../../types";

const layer = (id: string, kind: string, more: Partial<BoardItem> = {}) =>
  ({
    body: "",
    config: null,
    fontSize: null,
    height: 10,
    id,
    kind,
    width: 10,
    x: 0,
    y: 0,
    z: 1,
    ...more,
  }) as BoardItem;

const frame = layer("f", "frame", { height: 200, width: 350, z: 0 });
const contact = layer("t", "text", {
  body: "sam@acme.example\n\n555 0100\nacme.example",
  config: { visitorEdit: true },
  fontSize: 10,
  height: 60,
  textStyle: { lineHeight: 1.5 } as BoardItem["textStyle"],
  width: 200,
  x: 20,
  y: 100,
  z: 3,
});
const logo = layer("l", "reference", { height: 40, width: 40, x: 10, y: 10 });
const design = [frame, contact, logo];

it("splits each open text layer into one element per line", () => {
  const lines = linesOf(design);
  expect(lines.map((line) => line.body)).toEqual([
    "sam@acme.example",
    "555 0100",
    "acme.example",
  ]);
  // Each sits where its line was drawn; the empty line keeps its space.
  expect(lines.map((line) => line.y)).toEqual([100, 130, 145]);
  expect(lines.every((line) => line.frameId === "f")).toBe(true);
  expect(lines[0]?.from).toBe("t");
});

it("uses a copy's old words for a layer before splitting it", () => {
  const lines = linesOf(design, { t: "kim@acme.example" });
  expect(lines).toHaveLength(1);
  expect(lines[0]).toMatchObject({ body: "kim@acme.example", id: "t" });
});

it("draws a copy's elements in place of the design's open words", () => {
  const drawn = withTexts(design, linesOf(design));
  expect(drawn.some((item) => item.id === "t")).toBe(false);
  expect(drawn.filter((item) => item.kind === "text")).toHaveLength(3);
  expect(drawn.some((item) => item.id === "l")).toBe(true);
  const first = drawn.find((item) => item.body === "sam@acme.example");
  expect(first).toMatchObject({ fontSize: 10, width: 200, x: 20, z: 3 });
});

it("adds a new line under the last one, in its look", () => {
  const lines = linesOf(design);
  const made = newDeckText(frame, lines);
  expect(made).toMatchObject({ fontSize: 10, frameId: "f", x: 20, y: 160 });
  expect(made.id).not.toBe(lines[0]?.id);
});

it("keeps a moved element inside its frame", () => {
  const [line] = linesOf(design);
  if (!line) {
    throw new Error("no line");
  }
  expect(movedText(line, frame, 1000, -1000)).toMatchObject({ x: 150, y: 0 });
  expect(movedText(line, frame, 5, 5)).toMatchObject({ x: 25, y: 105 });
});
