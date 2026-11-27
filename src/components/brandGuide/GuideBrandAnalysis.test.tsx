import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import type { BrandGuidelines } from "../../../config/brandGuidelines";
import { GuideBrandAnalysis } from "./GuideBrandAnalysis";

const SAMPLE: BrandGuidelines = {
  audience: "For small product teams.",
  headlines: ["Craft, on a deadline."],
  imagery: "Close and tactile.",
  not: "a template shop",
  personality: [{ at: 0.8, from: "Loud", to: "Quiet" }],
  positioning: "The quiet craft layer.",
  story: "It began with a frustration.",
  values: [{ name: "Restraint", why: "Leave things out." }],
  voice: [
    {
      offBrand: "Supercharge everything!",
      onBrand: "Ship considered work.",
      principle: "Say less",
    },
  ],
};

it("renders each part of the analysis as a block", () => {
  const host = document.createElement("div");
  document.body.append(host);
  act(() =>
    createRoot(host).render(
      <GuideBrandAnalysis accent="#041045" guidelines={SAMPLE} photos={[]} />
    )
  );
  const text = host.textContent ?? "";
  for (const part of [
    "Who we serve",
    "The quiet craft layer.",
    "Where we come from",
    "Restraint",
    "Loud",
    "Quiet",
    "Clearly",
    "Say less",
    "Ship considered work.",
    "Supercharge everything!",
    "Craft, on a deadline.",
  ]) {
    expect(text).toContain(part);
  }
  // The imagery brief belongs to the guide's own Imagery section.
  expect(text).not.toContain("Close and tactile.");
  act(() => host.remove());
});
