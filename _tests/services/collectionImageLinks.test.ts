import { describe, expect, it } from "vitest";
import {
  announceImageSwap,
  type ImageSwap,
  onImageSwap,
} from "../../services/collectionImageLinks";

describe("collection image swaps", () => {
  it("reaches a listener in the same tab, and stops after unsubscribe", () => {
    const heard: ImageSwap[] = [];
    const stop = onImageSwap((swap) => heard.push(swap));
    announceImageSwap({ from: "https://a/old.png", to: "https://a/new.png" });
    stop();
    announceImageSwap({ from: "https://a/x.png", to: "https://a/y.png" });
    expect(heard).toEqual([
      { from: "https://a/old.png", to: "https://a/new.png" },
    ]);
  });
});
