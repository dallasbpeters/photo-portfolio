import { describe, expect, it } from "vitest";
import { clipLines } from "../../../../../src/boards/studio/layouts/clipLines";
import { keepLayoutWords } from "../../../../../src/boards/studio/layouts/layoutWords";

describe("the words carry across layouts", () => {
  const quote = {
    body: "Dorothea Lange",
    handle: "viaskai.com",
    headline: "A camera is a tool",
    layout: "quote",
  };

  it("keeps the typed words when the layout changes", () => {
    const next = keepLayoutWords(quote, { ...quote, layout: "event" });
    expect(next.headline).toBe("A camera is a tool");
    expect(next.body).toBe("Dorothea Lange");
    expect(next.handle).toBe("viaskai.com");
  });

  it("writes in the words an empty line showed, so the next layout keeps them", () => {
    const shown = () => ({
      headline: "From the brand",
      kicker: "New this week",
    });
    const before = { ...quote, headline: "", layout: "announce" };
    const next = keepLayoutWords(before, { ...before, layout: "event" }, shown);
    expect(next.headline).toBe("From the brand");
    expect(next.kicker).toBe("New this week");
    expect(next.body).toBe("Dorothea Lange");
  });

  it("keeps the words after a look resets the other settings", () => {
    const look = keepLayoutWords(quote, { headline: "", layout: "event" });
    expect(look.headline).toBe("A camera is a tool");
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

  it("drops words an older recipe put away by layout", () => {
    const old = { ...quote, "copy:event": '{"headline":"Old"}' };
    const next = keepLayoutWords(old, { ...old, layout: "event" });
    expect(next["copy:event"]).toBeUndefined();
    expect(next.headline).toBe("A camera is a tool");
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
