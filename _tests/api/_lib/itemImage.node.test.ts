import { describe, expect, it } from "vitest";
import { itemImageUrl } from "../../../api/_lib/itemImage.js";

/** Which picture an item's public image link serves. */

const row = (over: Record<string, unknown>) => ({
  config: null,
  image_url: null,
  kind: "reference",
  node_type: null,
  photo_url: null,
  result: null,
  ...over,
});

describe("itemImageUrl", () => {
  it("serves a placed picture's edited version, else the one placed", () => {
    expect(itemImageUrl(row({ image_url: "https://a/placed.png" }))).toBe(
      "https://a/placed.png"
    );
    expect(
      itemImageUrl(
        row({
          image_url: "https://a/placed.png",
          result: { url: "https://a/edited.png" },
        })
      )
    ).toBe("https://a/edited.png");
    expect(
      itemImageUrl(row({ kind: "photo", photo_url: "https://a/photo.jpg" }))
    ).toBe("https://a/photo.jpg");
  });

  it("serves the version picked on a generating node", () => {
    expect(
      itemImageUrl(
        row({
          config: { selectedVersion: 1 },
          kind: "op",
          node_type: "generate",
          result: {
            history: [{ url: "https://a/1.png" }, { url: "https://a/2.png" }],
          },
        })
      )
    ).toBe("https://a/2.png");
  });

  it("serves a frame's last render, and nothing for a text", () => {
    expect(
      itemImageUrl(
        row({ config: { renderUrl: "https://a/frame.png" }, kind: "frame" })
      )
    ).toBe("https://a/frame.png");
    expect(itemImageUrl(row({ kind: "text" }))).toBeNull();
  });

  it("never serves something that isn't a web address", () => {
    expect(itemImageUrl(row({ image_url: "javascript:alert(1)" }))).toBeNull();
  });
});
