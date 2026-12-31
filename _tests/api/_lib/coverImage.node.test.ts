import { beforeEach, describe, expect, it, vi } from "vitest";
import { type BrandKitDoc, EMPTY_KIT } from "../../../config/brandKit.js";
import {
  COVER_EDIT_MODEL,
  COVER_MODEL,
  MAX_COVER_IDEA,
} from "../../../config/coverScene.js";

const describeWithClaude = vi.fn();
const runFalImage = vi.fn();
vi.mock("../../../api/_lib/claudeVision.js", () => ({ describeWithClaude }));
vi.mock("../../../api/_lib/fal.js", () => ({ runFalImage }));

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
  describeWithClaude.mockReset();
  describeWithClaude.mockResolvedValue('"A hand lifts one glass slide."');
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

  it("takes only a public https picture", () => {
    expect(readCoverRequest({ idea: "a", matchUrl: COVER }).matchUrl).toBe(
      COVER
    );
    for (const matchUrl of ["blob:abc", "http://a.com/b.png", "file:///etc"]) {
      expect(() => readCoverRequest({ idea: "a", matchUrl })).toThrow(
        CoverError
      );
    }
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
  it("asks each of several for a different metaphor", () => {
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
    expect(sent().endpoint).toBe(COVER_MODEL);
    expect(sent().body).toMatchObject({
      image_size: { height: 1440, width: 2560 },
      num_images: 1,
      quality: "high",
    });
    expect(sent().body.prompt).toContain("A hand lifts one glass slide.");
    expect(sent().body).not.toHaveProperty("image_urls");
    expect(made).toMatchObject({
      height: 1440,
      scene: "A hand lifts one glass slide.",
      url: COVER,
      width: 2560,
    });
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

  it("sends the picture whose style is matched", async () => {
    await coverImage(kit, readCoverRequest({ idea: "a", matchUrl: COVER }));
    expect(sent().endpoint).toBe(COVER_EDIT_MODEL);
    expect(sent().body.image_urls).toEqual([COVER]);
    expect(sent().body.prompt).toContain("shows only how to draw");
  });

  it("changes a cover without finding a new scene", async () => {
    await coverImage(
      kit,
      readCoverRequest({ changeUrl: COVER, idea: "a smaller hand" })
    );
    expect(describeWithClaude).not.toHaveBeenCalled();
    expect(sent().endpoint).toBe(COVER_EDIT_MODEL);
    expect(sent().body.prompt).toContain(
      "Change this illustration: a smaller hand"
    );
  });
});
