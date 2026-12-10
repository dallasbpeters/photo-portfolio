import { describe, expect, it } from "vitest";
import { socialLayoutsTool } from "../../../../../src/boards/studio/layouts/socialLayouts";
import { defaultsOf } from "../../../../../src/boards/studio/tools";
import type { StudioValues } from "../../../../../src/boards/studio/types";

const tool = socialLayoutsTool;
const adjust = tool.adjust as NonNullable<typeof tool.adjust>;
const start: StudioValues = { ...defaultsOf(tool.params), layout: "quote" };

describe("picking a social layout", () => {
  it("starts it fresh: tuned settings go back to their defaults", () => {
    const tuned = {
      ...start,
      body: "Old body",
      headColor: "#123456",
      headline: "A quote's line",
      photos: "https://x.test/a.jpg",
      picture: "https://x.test/main.jpg",
      scale: 130,
      theme: "dark",
    };
    const next = adjust(tuned, { ...tuned, layout: "event" }, null);
    expect(next.layout).toBe("event");
    expect(next.scale).toBe(start.scale);
    expect(next.headline).toBe("");
    expect(next.body).toBe("");
    // The look stays: every layout in the same colors.
    expect(next.theme).toBe("dark");
    expect(next.headColor).toBe("#123456");
    // The person's own pictures stay.
    expect(next.picture).toBe("https://x.test/main.jpg");
    expect(next.photos).toBe("https://x.test/a.jpg");
  });

  it("leaves a preset, which changes more than the layout, as it comes", () => {
    const preset = {
      ...start,
      headline: "Preset line",
      layout: "event",
      scale: 120,
    };
    const next = adjust(start, preset, null);
    expect(next.scale).toBe(120);
    expect(next.headline).toBe("Preset line");
  });

  it("changes nothing else when the layout stays", () => {
    const tuned = { ...start, scale: 130 };
    expect(adjust(start, tuned, null).scale).toBe(130);
  });
});
