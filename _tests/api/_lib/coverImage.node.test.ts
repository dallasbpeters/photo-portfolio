import { beforeEach, describe, expect, it, vi } from "vitest";
import { FalError } from "../../../api/_lib/falError.js";
import { type BrandKitDoc, EMPTY_KIT } from "../../../config/brandKit.js";
import { COVER_MODELS } from "../../../config/coverModels.js";
import { COVER_STYLE, MAX_COVER_IDEA } from "../../../config/coverScene.js";

const DRAW = "openai/gpt-image-2.6/sunburst/text-to-image";
const EDIT = "openai/gpt-image-2.6/sunburst/edit";

const describeWithClaude = vi.fn();
const runFalImage = vi.fn();
vi.mock("../../../api/_lib/claudeVision.js", () => ({ describeWithClaude }));
vi.mock("../../../api/_lib/fal.js", () => ({ runFalImage }));
vi.mock("../../../api/_lib/coverPictures.js", () => ({
  pictureForModel: (url: string) => Promise.resolve(url),
}));

const { CoverError, coverImage, readCoverRequest, sceneBrief } = await import(
  "../../../api/_lib/coverImage.js"
);

const kit: BrandKitDoc = {
  ...EMPTY_KIT,
  palette: [
    { name: "Blue", role: "primary", value: "#0b41e0" },
    { name: "Mint", role: "", value: "#00ab8c" },
    { name: "Ink", role: "", value: "#2c312b" },
  ],
};

const COVER = "https://store.example.com/cover.png";

/** The endpoint and body of the one call made to fal. */
const sent = () => {
  const [endpoint, body] = runFalImage.mock.calls[0] ?? [];
  return { body, endpoint };
};

beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  describeWithClaude.mockReset();
  describeWithClaude.mockResolvedValue('"One page is lifted out of a drawer."');
  runFalImage.mockReset();
  runFalImage.mockResolvedValue({
    description: null,
    height: null,
    url: COVER,
    width: null,
  });
});

describe("readCoverRequest", () => {
  it("needs an idea, and keeps it to a length", () => {
    expect(() => readCoverRequest({ idea: "  " })).toThrow(CoverError);
    expect(readCoverRequest({ idea: "x".repeat(5000) }).idea).toHaveLength(
      MAX_COVER_IDEA
    );
  });

  it("takes only public https pictures, and a few", () => {
    const references = Array.from({ length: 9 }, () => ({ url: COVER }));
    expect(readCoverRequest({ idea: "a", references }).references).toEqual(
      Array.from({ length: 4 }, () => ({ url: COVER, use: "style" }))
    );
    for (const url of ["blob:abc", "http://a.com/b.png", "file:///etc"]) {
      expect(() =>
        readCoverRequest({ idea: "a", references: [{ url }] })
      ).toThrow(CoverError);
    }
  });

  it("uses references only as the model can", () => {
    const references = [{ url: COVER, use: "subject" }];
    const usesOf = (model: string) =>
      readCoverRequest({ idea: "a", model, references }).references.map(
        (r) => r.use
      );
    expect(usesOf("gpt")).toEqual(["subject"]);
    expect(usesOf("recraft")).toEqual(["style"]);
    expect(usesOf("recraft-pro")).toEqual([]);
  });

  it("won't pay a model to change a picture it can't be sent", () => {
    expect(() =>
      readCoverRequest({ changeUrl: COVER, idea: "a", model: "recraft" })
    ).toThrow(CoverError);
  });

  it("uses all four colors sent, or the brand's", () => {
    const colors = {
      accent: "#e3c51f",
      ground: "#111111",
      main: "#0b41e0",
      second: "#00ab8c",
    };
    expect(readCoverRequest({ colors, idea: "a" }).colors).toEqual(colors);
    expect(
      readCoverRequest({ colors: { ...colors, main: "red" }, idea: "a" }).colors
    ).toBeNull();
  });
});

describe("sceneBrief", () => {
  it("asks each of several for a different picture", () => {
    const first = sceneBrief({ avoid: [], idea: "trust", take: 1 });
    const third = sceneBrief({ avoid: ["A ladder"], idea: "trust", take: 3 });
    expect(first).toBe("Idea: trust");
    expect(third).toContain("number 3");
    expect(third).toContain("- A ladder");
  });
});

describe("coverImage", () => {
  it("draws the scene found for an idea, at the size asked", async () => {
    const made = await coverImage(
      kit,
      readCoverRequest({ idea: "checking a source", size: "cover" })
    );
    expect(sent().endpoint).toBe(DRAW);
    expect(sent().body).toMatchObject({
      image_size: { height: 1440, width: 2560 },
      num_images: 1,
      quality: "high",
    });
    expect(sent().body.prompt).toContain("One page is lifted out of a drawer.");
    expect(sent().body).not.toHaveProperty("image_urls");
    expect(made).toMatchObject({
      height: 1440,
      scene: "One page is lifted out of a drawer.",
      url: COVER,
      width: 2560,
    });
  });

  it("keeps what was asked for as the subject, and lab equipment out", async () => {
    await coverImage(kit, readCoverRequest({ idea: "a" }));
    const asked = String(describeWithClaude.mock.calls[0]?.[1]);
    expect(asked).toContain("keep it as the subject");
    expect(asked).toContain("Use them only when the request names them");
    expect(asked).not.toContain("No people");
    expect(asked).toContain("Never laboratory equipment");
  });

  it.each(COVER_MODELS)("tells $id to draw in the one look", async ({ id }) => {
    await coverImage(
      kit,
      readCoverRequest({ exact: true, idea: "A door.", model: id })
    );
    expect(sent().body.prompt).toContain(COVER_STYLE);
  });

  it("draws an exact scene as written, without asking for one", async () => {
    await coverImage(
      kit,
      readCoverRequest({ exact: true, idea: "A green door ajar." })
    );
    expect(describeWithClaude).not.toHaveBeenCalled();
    expect(sent().body.prompt).toContain("A green door ajar.");
  });

  it("still draws when no scene comes back", async () => {
    describeWithClaude.mockRejectedValue(new Error("busy"));
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await coverImage(kit, readCoverRequest({ idea: "slow science" }));
    expect(sent().body.prompt).toContain("slow science");
    quiet.mockRestore();
  });

  it("sends a picture to draw like, and shows Claude one to put in", async () => {
    await coverImage(
      kit,
      readCoverRequest({
        idea: "a",
        references: [
          { url: COVER, use: "style" },
          { url: `${COVER}?2`, use: "subject" },
        ],
      })
    );
    expect(describeWithClaude.mock.calls[0]?.[0]).toEqual([`${COVER}?2`]);
    expect(sent().endpoint).toBe(EDIT);
    expect(sent().body.image_urls).toEqual([COVER, `${COVER}?2`]);
    expect(sent().body.prompt).toContain("shows only how to draw");
  });

  it("gives an SVG model the brand's colors as values", async () => {
    const made = await coverImage(
      kit,
      readCoverRequest({ idea: "a", model: "recraft", size: "link" })
    );
    const { body, endpoint } = sent();
    expect(endpoint).toBe("fal-ai/recraft/v4.1/text-to-vector");
    expect(body.background_color).toEqual({ b: 43, g: 49, r: 44 });
    expect(body.colors).toContainEqual({ b: 224, g: 65, r: 11 });
    expect(body.prompt).toContain("no shading, gradient");
    expect(made).toMatchObject({ height: 1008, model: "recraft", width: 1920 });
  });

  it("names every color of a big brand, and sends as many as fit", async () => {
    const many = Array.from({ length: 18 }, (_, i) => ({
      name: `Tone ${i}`,
      role: "",
      value: `#${(i * 14).toString(16).padStart(2, "0")}80c0`,
    }));
    await coverImage(
      { palette: many },
      readCoverRequest({ idea: "a", model: "recraft" })
    );
    const { body } = sent();
    expect(body.colors).toHaveLength(10);
    for (const { value } of many) {
      expect(body.prompt).toContain(value);
    }
  });

  it("says in plain words that a model refused", async () => {
    runFalImage.mockRejectedValue(new FalError("at most 10 items", 422));
    const quiet = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    await expect(
      coverImage(kit, readCoverRequest({ idea: "a" }))
    ).rejects.toThrow("so nothing was drawn");
    expect(quiet).toHaveBeenCalled();
    quiet.mockRestore();
  });

  it("uses only the brand colors left on", async () => {
    await coverImage(
      kit,
      readCoverRequest({ brandColors: ["#0b41e0"], idea: "a" })
    );
    expect(sent().body.prompt).toContain("#0b41e0");
    expect(sent().body.prompt).not.toContain("#00ab8c");
  });

  it("changes a cover without finding a new scene", async () => {
    await coverImage(
      kit,
      readCoverRequest({ changeUrl: COVER, idea: "a smaller hand" })
    );
    expect(describeWithClaude).not.toHaveBeenCalled();
    expect(sent().endpoint).toBe(EDIT);
    expect(sent().body.prompt).toContain(
      "Change this illustration: a smaller hand"
    );
  });

  it("sends a change's references after the cover, in the order it says", async () => {
    const cube = "https://store.example.com/cube.png";
    await coverImage(
      kit,
      readCoverRequest({
        changeUrl: COVER,
        idea: "hold Cube (attached picture 2)",
        references: [{ url: cube, use: "subject" }],
      })
    );
    expect(describeWithClaude).not.toHaveBeenCalled();
    expect(sent().endpoint).toBe(EDIT);
    expect(sent().body.image_urls).toEqual([COVER, cube]);
    expect(sent().body.prompt).toContain(
      "Attached picture 2 is a reference for the change"
    );
  });
});
