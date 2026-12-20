import { expect, it } from "vitest";
import { typesFor } from "../../api/upload";

/** What the upload handler signs for, by where the file is going. */

it("takes audio for a kit's sound tracks, and nothing else there", () => {
  const sounds = typesFor("brand-sounds/k1/Morning Drive.mp3");
  expect(sounds).toContain("audio/mpeg");
  expect(sounds).toContain("audio/wav");
  expect(sounds.some((t) => t.startsWith("image/"))).toBe(false);
});

it("takes no audio anywhere else", () => {
  for (const path of [
    "brand-kits/logos/mark.svg",
    "portfolio/photo.jpg",
    "boards/clips/clip.mp4",
  ]) {
    expect(typesFor(path).some((t) => t.startsWith("audio/"))).toBe(false);
  }
});

it("keeps fonts and print jobs to their own types", () => {
  expect(typesFor("print-jobs/sheet.txt")).toEqual(["text/plain"]);
  expect(
    typesFor("brand-fonts/a.woff2").some((t) => t.startsWith("audio/"))
  ).toBe(false);
});
