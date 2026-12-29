import { expect, it } from "vitest";
import {
  trackFromLink,
  trackLink,
} from "../../../../../../apps/remotion/viaskai/src/lib/trackLinks";

const SECRET = "test-secret";
const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;
const PATH = "remotion-tracks/some-id/Slow piano & strings.wav";
const link = trackLink("https://studio.example", PATH, SECRET, NOW);

it("opens the track a link was made for", () => {
  expect(new URL(link).origin).toBe("https://studio.example");
  expect(trackFromLink(link, SECRET, NOW + DAY - 1)).toBe(PATH);
});

it("stops working after a day", () => {
  expect(trackFromLink(link, SECRET, NOW + DAY + 1)).toBeNull();
});

it("refuses a link changed to another file or a later date", () => {
  for (const [name, value] of [
    ["pathname", "remotion-tracks/other.wav"],
    ["expires", String(NOW + 9 * DAY)],
    ["signature", ""],
  ]) {
    const changed = new URL(link);
    changed.searchParams.set(name, value);
    expect(trackFromLink(changed.toString(), SECRET, NOW)).toBeNull();
  }
});

it("opens a finished video too", () => {
  const video = "renders/some-id/MainFilm16x9.mp4";
  const download = trackLink("https://studio.example", video, SECRET, NOW);
  expect(trackFromLink(download, SECRET, NOW)).toBe(video);
});

it("refuses anything outside the tracks and videos", () => {
  const other = trackLink(
    "https://studio.example",
    "snapshot-cache/a.json",
    SECRET,
    NOW
  );
  expect(trackFromLink(other, SECRET, NOW)).toBeNull();
});
