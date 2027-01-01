import { describe, expect, it } from "vitest";
import { coverRefusal } from "../../../api/_lib/coverRefusal";
import { FalError } from "../../../api/_lib/falError";
import { coverModel } from "../../../config/coverModels";

const saidFor = (words: string, status: number, sentPictures = false) =>
  coverRefusal(
    coverModel("recraft"),
    new FalError(`Image generation failed (${words})`, status),
    sentPictures
  );

describe("coverRefusal", () => {
  it("never shows fal's words about its own fields", () => {
    const said = saidFor("Sequence should have at most 10 items", 422, true);
    expect(said).toContain("asked Recraft 4.1 (SVG) for something it can't do");
    expect(said).not.toContain("Sequence");
    expect(said).toContain("GPT Image 2.6 (SVG) may still work");
  });

  it("says what to do about the kinds of no that have an answer", () => {
    expect(saidFor("User is locked. Exhausted balance.", 403)).toContain(
      "out of credit"
    );
    expect(saidFor("Flagged by a content checker", 422)).toContain(
      "Change the words"
    );
    expect(saidFor("Failed to load the image", 422, true)).toContain(
      "one of your pictures"
    );
    expect(saidFor("status 503", 503)).toContain("on its side");
  });

  it("doesn't blame a reference when none was sent", () => {
    expect(saidFor("Input should be a valid image size", 422)).not.toContain(
      "your pictures"
    );
  });

  it("doesn't blame a reference for a field with image in its name", () => {
    expect(saidFor("image_size: Input should be x", 422, true)).toContain(
      "a fault in the page"
    );
  });

  it("says when a model ran out of time, and passes our own words on", () => {
    const late = Object.assign(new Error("aborted"), { name: "TimeoutError" });
    const model = coverModel("gpt");
    expect(coverRefusal(model, late, false)).toContain("took too long");
    expect(
      coverRefusal(model, new Error("The model returned no image"), false)
    ).toBe("The model returned no image");
  });
});
