import { describe, expect, it } from "vitest";
import {
  type FitAsk,
  fitWords,
} from "../../../../../boards/studio/covers/themes/fitWords";

/** Every letter as wide as the next: enough to tell a short line from a long one. */
const ask = (text: string, width: number, height: number): FitAsk => ({
  face: { ref: null, tracking: 0, weight: 400 },
  height,
  leading: 1,
  measure: (line) => line.length * 0.5,
  text,
  width,
});

describe("breaking a headline into lines", () => {
  it("leaves no short word on a line of its own", () => {
    expect(
      fitWords(ask("Show the work, skip the hype", 1000, 1000)).lines
    ).toEqual(["Show the", "work, skip", "the hype"]);
    expect(
      fitWords(ask("Cite only what you have actually read", 1000, 700)).lines
    ).toEqual(["Cite only", "what you have", "actually read"]);
  });

  it("keeps a long word on its own line", () => {
    expect(
      fitWords(ask("Reproducible from the start", 1000, 700)).lines
    ).toEqual(["Reproducible", "from the start"]);
  });

  it("never sets the words wider or taller than the space", () => {
    for (const [width, height] of [
      [1600, 300],
      [1000, 1000],
      [400, 1600],
    ] as const) {
      const text = "Every claim needs a source you can open";
      const { lines, size } = fitWords(ask(text, width, height));
      expect(lines.join(" ")).toBe(text);
      expect(lines.length * size).toBeLessThanOrEqual(height);
      for (const line of lines) {
        expect(line.length * 0.5 * size).toBeLessThanOrEqual(width);
      }
    }
  });
});
