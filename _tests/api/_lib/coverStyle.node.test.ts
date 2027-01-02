import { beforeEach, describe, expect, it, vi } from "vitest";

/** Reading a style, with Claude's answer stood in for. */

const asked: { pictures: string[]; system: string }[] = [];
let answer = "";

vi.mock("../../../api/_lib/claudeVision.js", () => ({
  describeWithClaude: (pictures: string[], system: string) => {
    asked.push({ pictures, system });
    return Promise.resolve(answer);
  },
}));
vi.mock("../../../api/_lib/coverPictures.js", () => ({
  pictureForModel: (url: string) => Promise.resolve(`${url}?small`),
}));

const { MAX_READ_STYLE, readCoverStyle, styleFrom } = await import(
  "../../../api/_lib/coverStyle.js"
);
const { CoverError } = await import("../../../api/_lib/coverImage.js");

const PICTURE = "https://store.example.com/a.png";

beforeEach(() => {
  asked.length = 0;
  answer = "Name: Hatched ink\nStyle: Fine even hatching. No outlines.";
});

describe("reading a picture's style", () => {
  it("gives a name and the words", async () => {
    await expect(readCoverStyle(PICTURE)).resolves.toEqual({
      name: "Hatched ink",
      style: "Fine even hatching. No outlines.",
    });
    expect(asked[0]?.pictures).toEqual([`${PICTURE}?small`]);
    expect(asked[0]?.system).toContain("Never say what the picture shows");
    expect(asked[0]?.system).toContain("Never name a color");
  });

  it("asks for a picture with a public address, before it costs anything", async () => {
    await expect(readCoverStyle("")).rejects.toBeInstanceOf(CoverError);
    await expect(readCoverStyle("http://localhost/a.png")).rejects.toThrow();
    expect(asked).toHaveLength(0);
  });

  it("says so when nothing was read", async () => {
    answer = "Name: Nothing\nStyle: ";
    await expect(readCoverStyle(PICTURE)).rejects.toThrow();
  });
});

describe("Claude's answer", () => {
  it("is read with marks around it, and over several lines", () => {
    expect(
      styleFrom(
        '**Name:** "Cut paper"\n\n**Style:** Layered shapes.\nSoft edges.'
      )
    ).toEqual({ name: "Cut paper", style: "Layered shapes. Soft edges." });
  });

  it("is a style without a name when it is only words", () => {
    expect(styleFrom("Loose brush marks.")).toEqual({
      name: "From a picture",
      style: "Loose brush marks.",
    });
  });

  it("ends on a whole sentence when it runs long", () => {
    const long = styleFrom(`Style: ${"One more thing about it. ".repeat(80)}`);
    expect(long?.style.length).toBeLessThanOrEqual(MAX_READ_STYLE);
    expect(long?.style.endsWith("about it.")).toBe(true);
  });
});
