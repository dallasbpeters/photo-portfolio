import { describe, expect, it } from "vitest";
import {
  backgroundColorOf,
  isPlainBackground,
  withBackground,
} from "../../../boards/creative/frameBackground";
import { BLANK_ITEM } from "../../../components/admin/boardEditor/placement";
import type { BoardItem } from "../../../types";

const frame = {
  ...BLANK_ITEM,
  height: 300,
  id: "f",
  kind: "frame",
  width: 500,
  x: 0,
  y: 0,
  z: 0,
} as BoardItem;
const rect = (config: Record<string, unknown>) =>
  ({
    ...frame,
    config: { stroke: "#00000000", strokeWidth: 0, tool: "rect", ...config },
    id: "bg",
    kind: "drawing",
  }) as BoardItem;

describe("a frame's background colour", () => {
  it("is set on the frame, with no rectangle", () => {
    const next = withBackground([frame], frame, null, "#112233");
    expect(next).toHaveLength(1);
    expect(next[0]?.config?.fill).toBe("#112233");
  });

  it("folds a plain background rectangle into the frame", () => {
    const bg = rect({ fill: "#ffffff" });
    expect(isPlainBackground(bg)).toBe(true);
    const next = withBackground([frame, bg], frame, bg, "#112233");
    expect(next.map((i) => i.id)).toEqual(["f"]);
    expect(next[0]?.config?.fill).toBe("#112233");
  });

  it("keeps a background rectangle with a picture, and colours it", () => {
    const bg = rect({ fill: "#ffffff", fillImage: "https://x/p.png" });
    expect(isPlainBackground(bg)).toBe(false);
    const next = withBackground([frame, bg], frame, bg, "#112233");
    expect(next.map((i) => i.id)).toEqual(["f", "bg"]);
    expect(next[1]?.config?.fill).toBe("#112233");
    expect(next[0]?.config?.fill).toBeUndefined();
  });

  it("shows the frame's colour, else the old rectangle's", () => {
    expect(backgroundColorOf(frame, rect({ fill: "#abcdef" }))).toBe("#abcdef");
    expect(
      backgroundColorOf({ ...frame, config: { fill: "#010203" } }, null)
    ).toBe("#010203");
    expect(backgroundColorOf(frame, null)).toBe("#00000000");
  });
});
