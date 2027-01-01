import { expect, it } from "vitest";
import {
  putSlot,
  slotNamesIn,
  slotsFor,
  writeOut,
  writtenIn,
} from "../../../../../boards/studio/covers/themes/slotWords";

const EVERY = ["body", "headline", "label"] as const;

it("reads the picture first, then the words for each part", () => {
  expect(
    writtenIn(
      "A stack of pages @headline Every claim earns its place\n@body We don't invent. @label Precision"
    )
  ).toEqual({
    picture: "A stack of pages",
    words: {
      body: "We don't invent.",
      headline: "Every claim earns its place",
      label: "Precision",
    },
  });
});

it("leaves out what isn't written", () => {
  expect(writtenIn("").words).toEqual({ body: "", headline: "", label: "" });
  expect(writtenIn("Two hands").picture).toBe("Two hands");
  expect(writtenIn("@headline").words.headline).toBe("");
});

it("takes title and text as other names, and an address as neither", () => {
  expect(writtenIn("@title One @text Two").words).toMatchObject({
    body: "Two",
    headline: "One",
  });
  expect(writtenIn("write to me@body.com").words.body).toBe("");
  expect(writtenIn("@headlines and more").words.headline).toBe("");
});

it("does not take a picture's name for a part", () => {
  expect(writtenIn("Next to the\u2003@Label maker").words.label).toBe("");
});

it("does not take an @ still being typed for one of the words", () => {
  expect(writtenIn("@headline One @").words.headline).toBe("One");
  expect(writtenIn("@headline One @he").words.headline).toBe("One");
  expect(writtenIn("@headline Ask @nobody").words.headline).toBe("Ask @nobody");
  expect(writtenIn("A hand @").picture).toBe("A hand");
});

it("writes a cover out as it can be typed", () => {
  const text = "A hand\n@headline One\n@body Two";
  expect(writeOut(writtenIn(text))).toBe(text);
});

it("offers the parts a theme has, by what was typed", () => {
  const ids = (typed: string, has: readonly (typeof EVERY)[number][]) =>
    slotsFor(typed, has).map(({ id }) => id);
  expect(ids("", EVERY)).toEqual(["headline", "body", "label"]);
  expect(ids("ti", EVERY)).toEqual(["headline"]);
  expect(ids("b", ["headline"])).toEqual([]);
});

it("puts a part's name where the @ was", () => {
  expect(putSlot("A hand @he", 7, 10, "headline")).toEqual({
    caret: 17,
    text: "A hand @headline ",
  });
  expect(slotNamesIn("A @body b")).toEqual([{ at: 2, to: 7 }]);
});
