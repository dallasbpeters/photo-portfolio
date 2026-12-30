import { describe, expect, it } from "vitest";
import { blobStem } from "../../../api/_lib/blobName";

const DAY = new Date("2026-12-29T15:00:00Z");

describe("blobStem", () => {
  it("names a picture after its prompt and the day", () => {
    expect(blobStem("A photo of a red barn at dusk", DAY)).toBe(
      "a-photo-of-a-red-barn-at-dusk-12-29-2026"
    );
  });

  it("keeps only the first words of a long prompt", () => {
    expect(
      blobStem(
        "A photo of a red barn at dusk, with snow, fog, film grain, 35mm",
        DAY
      )
    ).toBe("a-photo-of-a-red-barn-at-dusk-12-29-2026");
  });

  it("drops characters a file name cannot hold", () => {
    expect(blobStem("  Café / “neon” sign!!  ", DAY)).toBe(
      "cafe-neon-sign-12-29-2026"
    );
  });

  it("falls back to 'image' when the prompt has no words", () => {
    expect(blobStem("???", DAY)).toBe("image-12-29-2026");
  });
});
