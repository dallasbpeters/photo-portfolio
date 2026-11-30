import { describe, expect, it } from "vitest";
import { clipLines } from "../../../../../src/boards/studio/layouts/clipLines";
import { keepLayoutWords } from "../../../../../src/boards/studio/layouts/layoutWords";

describe("each layout keeps its own words", () => {
  const quote = {
    body: "Dorothea Lange",
    handle: "viaskai.com",
    headline: "A camera is a tool",
    layout: "quote",
  };

  it("puts the words away and starts the next layout empty", () => {
    const next = keepLayoutWords(quote, { ...quote, layout: "event" });
    expect(next.headline).toBe("");
    expect(next.body).toBe("");
    // The handle is the brand's: it stays.
    expect(next.handle).toBe("viaskai.com");
  });

  it("brings a layout's words back when it is picked again", () => {
    const event = keepLayoutWords(quote, { ...quote, layout: "event" });
    const typed = { ...event, headline: "Opening night" };
    const back = keepLayoutWords(typed, { ...typed, layout: "quote" });
    expect(back.headline).toBe("A camera is a tool");
    expect(back.body).toBe("Dorothea Lange");
    const again = keepLayoutWords(back, { ...back, layout: "event" });
    expect(again.headline).toBe("Opening night");
  });

  it("keeps words the change brings itself, and leaves other changes alone", () => {
    const preset = keepLayoutWords(quote, {
      ...quote,
      headline: "From a preset",
      layout: "event",
    });
    expect(preset.headline).toBe("From a preset");
    const same = keepLayoutWords(quote, { ...quote, headline: "Edited" });
    expect(same).toEqual({ ...quote, headline: "Edited" });
  });

  it("finds put-away words after a look resets the other settings", () => {
    const event = keepLayoutWords(quote, { ...quote, layout: "event" });
    // A look tile starts from the defaults: no put-away words in it.
    const look = keepLayoutWords(event, { headline: "", layout: "quote" });
    expect(look.headline).toBe("A camera is a tool");
  });
});

describe("clipLines", () => {
  const measure = (t: string) => t.length;

  it("cuts to the lines allowed and ends with an ellipsis", () => {
    const out = clipLines(["one two three", "four five", "six"], measure, {
      lead: 10,
      lineH: 10,
      maxLines: 2,
      w: 10,
    });
    expect(out).toEqual(["one two three", "four five…"]);
  });

  it("cuts to the height allowed, and gives nothing when no line fits", () => {
    const room = { lead: 10, lineH: 12, w: 99 };
    expect(clipLines(["a", "b", "c"], measure, { ...room, maxH: 22 })).toEqual([
      "a",
      "b…",
    ]);
    expect(clipLines(["a", "b"], measure, { ...room, maxH: 5 })).toEqual([]);
  });
});
