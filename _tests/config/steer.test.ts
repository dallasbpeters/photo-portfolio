import { describe, expect, it } from "vitest";
import {
  cleanSteer,
  configWithSteer,
  MAX_REJECTED,
  markOf,
  steering,
  steerOf,
  withMark,
} from "../../config/steer";

const A = "https://x.test/a.png";
const B = "https://x.test/b.png";

describe("steering an image node", () => {
  it("marks a picture, moves it between lists, and clears it", () => {
    let s = steerOf(null);
    s = withMark(s, A, "rejected", "too glossy");
    expect(markOf(s, A)).toBe("rejected");
    expect(steering(s)).toBe(true);
    s = withMark(s, A, "liked");
    expect(s.rejected).toEqual([]);
    expect(s.liked).toEqual([{ note: "too glossy", url: A }]);
    s = withMark(s, A, null);
    expect(markOf(s, A)).toBeNull();
  });

  it("keeps the newest rejects only, and drops what is not a picture", () => {
    const rejected = Array.from({ length: 9 }, (_, i) => ({
      url: `https://x.test/${i}.png`,
    }));
    const clean = cleanSteer({
      liked: [
        { url: "javascript:alert(1)" },
        { note: "x".repeat(500), url: B },
      ],
      rejected,
    });
    expect(clean?.rejected).toHaveLength(MAX_REJECTED);
    expect(clean?.rejected.at(-1)?.url).toBe("https://x.test/8.png");
    expect(clean?.liked).toEqual([{ note: "x".repeat(200), url: B }]);
  });

  it("is off when switched off, and leaves no empty steer on the node", () => {
    const s = withMark(steerOf(null), A, "rejected");
    expect(steering({ ...s, off: true })).toBe(false);
    expect(
      configWithSteer({ model: "m" }, { liked: [], rejected: [] })
    ).toEqual({ model: "m" });
  });
});
