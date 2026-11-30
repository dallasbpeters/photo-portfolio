import { describe, expect, it } from "vitest";
import { AD_SIZES, sizeTitle } from "../../../../config/adLayout";
import {
  packFileName,
  packSizesFor,
  SOCIAL_PACK,
  socialPackFiles,
  socialPackPlan,
} from "../../../../src/boards/io/socialPack";
import type { BoardItem } from "../../../../src/types";

const item = (patch: Partial<BoardItem>): BoardItem =>
  ({
    body: "",
    config: { designed: true },
    fontSize: null,
    height: 100,
    id: "a",
    kind: "photo",
    rotation: 0,
    width: 100,
    x: 0,
    y: 0,
    z: 1,
    ...patch,
  }) as BoardItem;

const size = (id: string) => {
  const found = AD_SIZES.find((s) => s.id === id);
  if (!found) {
    throw new Error(id);
  }
  return found;
};

const square = size("ig-square");
const frame = item({
  body: sizeTitle(square),
  height: 540,
  id: "f",
  kind: "frame",
  width: 540,
});
const photo = item({ height: 540, id: "p", width: 540 });

describe("packFileName", () => {
  it("names a file for its platform and exact size", () => {
    expect(packFileName(square)).toBe("instagram/post-square-1080x1080.png");
    expect(packFileName(size("li-post"))).toBe("linkedin/post-1200x627.png");
  });

  it("gives every size in the pack its own name", () => {
    const names = SOCIAL_PACK.map((id) => packFileName(size(id)));
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("packSizesFor", () => {
  it("leaves out only the size the frame already is", () => {
    const ids = packSizesFor(frame, AD_SIZES).map((s) => s.id);
    expect(ids).not.toContain("ig-square");
    expect(ids).toContain("fb-square");
    expect(ids).toHaveLength(SOCIAL_PACK.length - 1);
  });

  it("covers every platform, LinkedIn covers, Google Business and ChatGPT too", () => {
    const ids = packSizesFor(frame, AD_SIZES);
    for (const id of [
      "li-company-cover",
      "li-banner",
      "gbp-cover",
      "chatgpt-cover",
    ]) {
      expect(ids.map((s) => s.id)).toContain(id);
    }
    expect(new Set(ids.map((s) => s.group)).size).toBe(12);
  });
});

describe("socialPackPlan", () => {
  it("draws the frame itself, then a copy at each size, without changing the board", () => {
    const items = [frame, photo];
    const sizes = packSizesFor(frame, AD_SIZES);
    const plan = socialPackPlan(items, "f", sizes);
    expect(plan?.entries.map((e) => e.name)).toEqual([
      packFileName(square),
      ...sizes.map(packFileName),
    ]);
    expect(items).toHaveLength(2);
  });

  it("is nothing for an item that is not a frame", () => {
    expect(socialPackPlan([photo], "p", [square])).toBeNull();
  });
});

describe("socialPackFiles", () => {
  it("draws each size at its exact pixels and names any that fail", async () => {
    const story = size("ig-story");
    const drawn: string[] = [];
    const { failed, files } = await socialPackFiles(
      [frame, photo],
      "f",
      [size("ig-portrait"), story],
      () => undefined,
      (target, _items, at) => {
        drawn.push(at.id);
        if (target.body === sizeTitle(story)) {
          return Promise.reject(new Error("no canvas"));
        }
        return Promise.resolve(new Blob([new Uint8Array([1, 2, 3])]));
      }
    );
    expect(files.map((f) => f.name)).toEqual([
      "instagram/post-square-1080x1080.png",
      "instagram/post-portrait-1080x1350.png",
    ]);
    expect(failed).toEqual([packFileName(story)]);
    expect(drawn).toEqual(["ig-square", "ig-portrait", "ig-story"]);
  });
});

describe("socialPackFiles, drawn for real", () => {
  it("draws each file at the platform's exact pixel size", async () => {
    const plain = item({
      body: sizeTitle(square),
      config: { designed: true, fill: "#041045" },
      height: 540,
      id: "f",
      kind: "frame",
      width: 540,
    });
    const { failed, files } = await socialPackFiles(
      [plain],
      "f",
      [size("ig-story"), size("li-post")],
      () => undefined
    );
    expect(failed).toEqual([]);
    const sizes = await Promise.all(
      files.map(async (f) => {
        const bitmap = await createImageBitmap(new Blob([f.bytes]));
        return `${f.name} ${bitmap.width}x${bitmap.height}`;
      })
    );
    expect(sizes).toEqual([
      "instagram/post-square-1080x1080.png 1080x1080",
      "instagram/story-reel-1080x1920.png 1080x1920",
      "linkedin/post-1200x627.png 1200x627",
    ]);
  });
});
