import { expect, it } from "vitest";
import { cleanCardLook } from "../../config/cardLook.js";

const media = (position: unknown) =>
  cleanCardLook({ media: { position, url: "https://x.test/a.png" } })?.media
    ?.position;

it("keeps a card picture's place among the nine, else the middle", () => {
  expect(media("top left")).toBe("top left");
  expect(media("bottom right")).toBe("bottom right");
  // Saved before there were nine.
  expect(media("top")).toBe("top");
  expect(media("somewhere")).toBe("center");
});
