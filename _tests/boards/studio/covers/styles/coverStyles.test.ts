import { describe, expect, it } from "vitest";
import {
  type CoverStyle,
  isInUse,
  styleOf,
  valuesOf,
  withStyle,
} from "../../../../../boards/studio/covers/styles/coverStyles";

const PICTURE = "https://store.example.com/a.png";
const COLORS = {
  accent: "#e3c51f",
  ground: "#f4f1e8",
  main: "#0b41e0",
  second: "#00ab8c",
};
const HATCHED: CoverStyle = {
  colors: COLORS,
  id: "1",
  name: "Hatched ink",
  picture: PICTURE,
  style: "Fine even hatching, no outlines.",
  usesColors: false,
};
const BARE = { accent: "", ground: "", main: "", second: "", style: "" };

describe("a style of one's own", () => {
  it("comes back from the site as it was saved", () => {
    const style = { ...HATCHED, usesColors: true };
    expect(
      styleOf({
        id: "1",
        name: style.name,
        tool: "cover-style",
        updatedAt: "",
        values: valuesOf(style),
      })
    ).toEqual(style);
  });

  it("changes how covers are drawn, and leaves their colors", () => {
    const picked = { ...BARE, main: "#123456" };
    const now = withStyle(picked, HATCHED, []);
    expect(now).toEqual({ ...picked, style: HATCHED.style });
    expect(isInUse(now, HATCHED)).toBe(true);
  });

  it("brings the picture's colors when asked to, and takes them along", () => {
    const own = { ...HATCHED, usesColors: true };
    const now = withStyle(BARE, own, [own]);
    expect(now).toEqual({ ...COLORS, style: own.style });
    expect(withStyle(now, null, [own])).toEqual(BARE);
  });

  it("keeps colors picked by hand when it goes", () => {
    const own = { ...HATCHED, usesColors: true };
    const now = { ...withStyle(BARE, own, [own]), main: "#123456" };
    expect(withStyle(now, null, [own])).toEqual({ ...now, style: "" });
  });
});
