import { describe, expect, it } from "vitest";
import { sourceOf } from "../../../../components/client/print/refreshPrintFiles";

describe("sourceOf", () => {
  it("reads the board and the frame a print file was made from", () => {
    expect(sourceOf({ source: "board-1:frame-2" })).toEqual({
      boardId: "board-1",
      frameId: "frame-2",
    });
  });

  it("is null for a file with no frame", () => {
    expect(sourceOf({ source: "uploaded" })).toBeNull();
  });
});
