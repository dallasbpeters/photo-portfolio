import { expect, it } from "vitest";
import { cleanTexts } from "../../config/deckTexts";

const text = {
  body: "Hello",
  fontSize: 12,
  frameId: "f1",
  height: 15,
  id: "a",
  width: 100,
  x: 1,
  y: 2,
};

it("keeps text elements on the design's own frames", () => {
  const kept = cleanTexts(
    [
      text,
      { ...text, frameId: "other", id: "b" },
      { ...text, id: "a" },
      { ...text, id: "c", width: 0 },
      { ...text, id: "bad id!" },
      "nonsense",
    ],
    new Set(["f1"])
  );
  expect(kept?.map((one) => one.id)).toEqual(["a"]);
  expect(kept?.[0]).toMatchObject({ body: "Hello", fontSize: 12 });
});

it("tells none of its own apart from an empty list", () => {
  expect(cleanTexts(undefined)).toBeNull();
  expect(cleanTexts([])).toEqual([]);
});
