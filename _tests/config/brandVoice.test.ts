import { describe, expect, it } from "vitest";
import { type BrandKitDoc, sanitizeKitDoc } from "../../config/brandKit";
import { brandVoiceContext } from "../../config/brandVoice";

const doc = (over: Record<string, unknown>): BrandKitDoc =>
  sanitizeKitDoc({ ...over });

describe("brandVoiceContext", () => {
  it("carries the guidelines' voice principles, headlines and audience", () => {
    const text = brandVoiceContext(
      doc({
        guidelines: {
          audience: "Scientists who need decisions fast",
          headlines: ["Research moves fast. Decisions should keep pace."],
          positioning: "Evidence to action",
          voice: [
            {
              offBrand: "Revolutionary AI synergy!",
              onBrand: "Cut the review from weeks to days.",
              principle: "Plain and exact",
            },
          ],
        },
        voice: "Calm, specific, never hype.",
      })
    );
    expect(text).toContain("Positioning: Evidence to action");
    expect(text).toContain("Who it is for: Scientists who need decisions fast");
    expect(text).toContain(
      "- Plain and exact. Say: Cut the review from weeks to days. Not: Revolutionary AI synergy!"
    );
    expect(text).toContain(
      "- Research moves fast. Decisions should keep pace."
    );
    expect(text).toContain("Voice notes: Calm, specific, never hype.");
  });

  it("is empty for a kit that says nothing about its voice", () => {
    expect(brandVoiceContext(doc({}))).toBe("");
    expect(brandVoiceContext(null)).toBe("");
  });
});
