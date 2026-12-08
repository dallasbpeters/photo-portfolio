import { expect, it } from "vitest";
import {
  EMPTY_RECORD,
  extensionOf,
  fileNames,
  labelOf,
  planSync,
  SOUND_RULES,
} from "../../../../../src/boards/brand/kitSync/plan";

/** A kit's Sounds folder, planned with the sound rules. */

const TRACK = {
  label: "Morning Drive",
  url: "https://blob.test/brand-sounds/k/morning.mp3",
};

it("names a track's file by its label and ending", () => {
  expect(fileNames([TRACK], EMPTY_RECORD, SOUND_RULES).get(TRACK.url)).toBe(
    "Morning Drive.mp3"
  );
  expect(extensionOf("https://x.test/a.wav?v=2", SOUND_RULES)).toBe("wav");
  expect(extensionOf("https://x.test/track", SOUND_RULES)).toBe("mp3");
});

it("downloads a kit's track into the empty folder", () => {
  expect(planSync([TRACK], [], EMPTY_RECORD, SOUND_RULES)).toEqual([
    { kind: "download", name: "Morning Drive.mp3", url: TRACK.url },
  ]);
});

it("adds a track dropped into the folder, and ignores other files", () => {
  const actions = planSync(
    [],
    [
      { name: "Envato Upbeat.wav", sha: "a" },
      { name: "cover.png", sha: "b" },
      { name: "notes.txt", sha: "c" },
    ],
    EMPTY_RECORD,
    SOUND_RULES
  );
  expect(actions).toEqual([{ kind: "add", name: "Envato Upbeat.wav" }]);
  expect(labelOf("Envato Upbeat.wav", SOUND_RULES)).toBe("Envato Upbeat");
});

it("leaves sound files alone with the logo rules", () => {
  expect(planSync([], [{ name: "song.mp3", sha: "a" }], EMPTY_RECORD)).toEqual(
    []
  );
});
