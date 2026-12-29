import { expect, it } from "vitest";
import {
  AUDIENCE_FILES,
  newestRender,
} from "../../../../../../apps/remotion/viaskai/src/lib/audienceLinks";
import { COMPOSITION_IDS } from "../../../../../../apps/remotion/viaskai/types/constants";

const file = (pathname: string, day: number) => ({
  pathname,
  uploadedAt: new Date(Date.UTC(2027, 0, day)),
});

it("has an address for every audience video, wide and tall", () => {
  const others = ["Approach", "Film", "Landing", "MainFilm", "Reel"];
  const audiences = COMPOSITION_IDS.filter(
    (id) => !others.some((name) => id.startsWith(name))
  );
  expect(AUDIENCE_FILES.size).toBe(12);
  expect([...AUDIENCE_FILES.values()].sort()).toEqual([...audiences].sort());
});

it("plays the newest render of the video asked for", () => {
  const files = [
    file("renders/a/MedicalWriting16x9.mp4", 2),
    file("renders/b/MedicalWriting16x9.mp4", 5),
    file("renders/c/MedicalWriting16x9.mp4", 3),
    file("renders/d/MedicalWriting9x16.mp4", 9),
  ];
  expect(newestRender(files, "medical-writing-16x9.mp4")).toBe(files[1]);
});

it("keeps every other file private", () => {
  const files = [
    file("renders/a/MainFilm16x9.mp4", 1),
    file("remotion-tracks/b/MedicalWriting16x9.mp4", 1),
  ];
  for (const name of [
    "medical-writing-16x9.mp4",
    "main-film-16x9.mp4",
    "MainFilm16x9.mp4",
    "../a/MainFilm16x9.mp4",
    "constructor",
  ]) {
    expect(newestRender(files, name)).toBeNull();
  }
});
