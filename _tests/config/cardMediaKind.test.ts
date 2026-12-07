import { expect, it } from "vitest";
import { cardMediaKind } from "../../config/cardLook";

/** A card's media plays as a video from the moment it is picked. */

it("knows a video link from a picture link", () => {
  expect(cardMediaKind("https://cdn.example/clip.mp4")).toBe("video");
  expect(cardMediaKind("https://cdn.example/clip.webm?v=2")).toBe("video");
  expect(cardMediaKind("https://cdn.example/photo.jpg")).toBe("image");
});
