import { describe, expect, it } from "vitest";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import { socialLayoutsTool } from "../../../../../src/boards/studio/layouts/socialLayouts";
import { recording } from "../../../../../src/boards/studio/layouts/tape";
import {
  DEFAULT_PALETTE,
  defaultsOf,
} from "../../../../../src/boards/studio/tools";

const BODY = "Shot at first light.";
const LAYOUTS = ["announce", "photo-caption", "photo-full", "split", "event"];

const bodySizes = (size: { height: number; width: number }) => {
  const base = defaultsOf(socialLayoutsTool.params);
  return LAYOUTS.map((layout) => {
    const ops = recording(() =>
      socialLayoutsTool.render(
        { ...base, body: BODY, headline: "A short headline", layout },
        { ...size, image: null, palette: DEFAULT_PALETTE }
      )
    );
    const body = ops.find((op) => op.kind === "text" && op.text === BODY);
    return body?.kind === "text" ? Math.round(body.size) : null;
  });
};

describe("social layouts share one type scale", () => {
  it("sets the same body text at the same size on every layout", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    for (const size of [
      { height: 1080, width: 1080 },
      { height: 1500, width: 1000 },
    ]) {
      const sizes = bodySizes(size);
      expect(sizes.every((s) => s !== null)).toBe(true);
      expect(new Set(sizes).size, JSON.stringify(sizes)).toBe(1);
    }
  });

  it("lets the Type section's exact body size win on every layout", async () => {
    await fontReady("DM Sans", 400);
    const base = defaultsOf(socialLayoutsTool.params);
    for (const layout of LAYOUTS) {
      const ops = recording(() =>
        socialLayoutsTool.render(
          { ...base, body: BODY, bodyPx: 30, layout },
          {
            height: 1080,
            image: null,
            palette: DEFAULT_PALETTE,
            width: 1080,
          }
        )
      );
      const body = ops.find((op) => op.kind === "text" && op.text === BODY);
      expect(body?.kind === "text" && body.size, layout).toBe(30);
    }
  });
});
