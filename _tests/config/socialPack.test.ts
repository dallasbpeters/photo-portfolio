import { describe, expect, it } from "vitest";
import {
  cleanPackFiles,
  isPackToken,
  packGroups,
} from "../../config/socialPack";

const blob = "https://abc123.public.blob.vercel-storage.com/boards/packs/a.png";

describe("cleanPackFiles", () => {
  it("keeps real sizes in our store, with size facts from the size list", () => {
    const files = cleanPackFiles([
      {
        group: "Fake",
        h: 1,
        name: "linkedin/post-1200x627.png",
        sizeId: "li-post",
        url: blob,
        w: 1,
      },
    ]);
    expect(files).toEqual([
      {
        group: "LinkedIn",
        h: 627,
        label: "Post",
        name: "linkedin/post-1200x627.png",
        sizeId: "li-post",
        url: blob,
        w: 1200,
      },
    ]);
  });

  it("drops unknown sizes, other hosts, odd names and repeats", () => {
    expect(
      cleanPackFiles([
        { name: "x/a.png", sizeId: "nope", url: blob },
        { name: "x/a.png", sizeId: "pin", url: "https://evil.example/a.png" },
        { name: "../a.png", sizeId: "pin", url: blob },
        { name: "pinterest/pin-1000x1500.png", sizeId: "pin", url: blob },
        { name: "pinterest/pin-1000x1500.png", sizeId: "pin", url: blob },
      ]).map((f) => f.sizeId)
    ).toEqual(["pin"]);
  });
});

describe("packGroups", () => {
  it("lists platforms in the size list's order", () => {
    const files = cleanPackFiles([
      { name: "chatgpt/a.png", sizeId: "chatgpt-ad", url: blob },
      { name: "instagram/a.png", sizeId: "ig-story", url: blob },
    ]);
    expect(packGroups(files)).toEqual(["Instagram", "ChatGPT"]);
  });
});

describe("isPackToken", () => {
  it("takes base64url tokens only", () => {
    expect(isPackToken("AbCdEfGhIjKlMnOpQrSt-_")).toBe(true);
    expect(isPackToken("short")).toBe(false);
    expect(isPackToken("has spaces in it 1234")).toBe(false);
  });
});
