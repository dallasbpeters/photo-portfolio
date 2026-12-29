import { describe, expect, it } from "vitest";
import { applySvgWriteback } from "../../../boards/io/applySvgWriteback";
import type { BoardItem } from "../../../types";

const picture = {
  height: 100,
  id: "logo",
  imageUrl: "https://blob/old.svg",
  kind: "photo",
  thumbUrl: "https://blob/old.svg",
  width: 100,
  x: 0,
  y: 0,
  z: 1,
} as BoardItem;

describe("applySvgWriteback", () => {
  it("shows the recolored file on a placed picture", () => {
    const next = applySvgWriteback("board", picture, {
      imageUrl: "https://blob/new.svg",
    });
    expect(next.imageUrl).toBe("https://blob/new.svg");
    expect(next.thumbUrl).toBe("https://blob/new.svg");
  });

  it("adds the edit as the newest version of a node with results", () => {
    const next = applySvgWriteback(null, picture, {
      result: {
        history: [{ url: "https://blob/a.png" }, { url: "https://blob/b.svg" }],
        url: "https://blob/a.png",
      },
    });
    expect(next.config?.selectedVersion).toBe(1);
  });

  it("leaves the item alone when the server sent nothing", () => {
    expect(applySvgWriteback("board", picture, {})).toBe(picture);
  });
});
