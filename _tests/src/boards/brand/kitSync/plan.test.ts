import { expect, it } from "vitest";
import {
  EMPTY_RECORD,
  extensionOf,
  fileNames,
  labelOf,
  planSync,
  recordOf,
  SOUND_RULES,
} from "../../../../../src/boards/brand/kitSync/plan";

/** What a kit and its folder on the Mac need, to be in step. */

const MARK = { label: "Mark", url: "https://blob.test/mark-a.svg" };
const WORD = { label: "Wordmark", url: "https://blob.test/word-a.png" };

it("names each logo's file by its label and type, uniquely", () => {
  const names = fileNames(
    [MARK, { label: "Mark", url: "https://blob.test/other.svg" }, WORD],
    EMPTY_RECORD
  );
  expect([...names.values()]).toEqual([
    "Mark.svg",
    "Mark 2.svg",
    "Wordmark.png",
  ]);
  expect(extensionOf("https://x.test/a.JPEG?v=1")).toBe("jpg");
});

it("downloads every logo into an empty folder", () => {
  expect(planSync([MARK, WORD], [], EMPTY_RECORD)).toEqual([
    { kind: "download", name: "Mark.svg", url: MARK.url },
    { kind: "download", name: "Wordmark.png", url: WORD.url },
  ]);
});

const synced = recordOf({
  files: { "Mark.svg": { sha: "s1", url: MARK.url } },
  removed: [],
});

it("does nothing when nothing changed", () => {
  expect(planSync([MARK], [{ name: "Mark.svg", sha: "s1" }], synced)).toEqual(
    []
  );
});

it("uploads a file edited on the Mac in place of the logo", () => {
  expect(planSync([MARK], [{ name: "Mark.svg", sha: "s2" }], synced)).toEqual([
    { kind: "upload", name: "Mark.svg", url: MARK.url },
  ]);
});

it("downloads a logo changed in the kit over an unedited file", () => {
  const moved = { ...MARK, url: "https://blob.test/mark-b.svg" };
  // Same label, new address: the same file name, brought up to date.
  expect(planSync([moved], [{ name: "Mark.svg", sha: "s1" }], synced)).toEqual([
    { kind: "download", name: "Mark.svg", url: moved.url },
  ]);
});

it("adds a new picture dropped into the folder, and ignores other files", () => {
  const actions = planSync(
    [MARK],
    [
      { name: "Mark.svg", sha: "s1" },
      { name: "Badge.svg", sha: "b1" },
      { name: "notes.txt", sha: "n1" },
    ],
    synced
  );
  expect(actions).toEqual([{ kind: "add", name: "Badge.svg" }]);
});

it("forgets a file deleted on the Mac, and doesn't bring it back", () => {
  expect(planSync([MARK], [], synced)).toEqual([
    { kind: "forget", name: "Mark.svg" },
  ]);
  const after = recordOf({ files: {}, removed: ["Mark.svg"] });
  expect(planSync([MARK], [], after)).toEqual([]);
});

it("leaves the file of a logo removed from the kit, and never re-adds it", () => {
  expect(planSync([], [{ name: "Mark.svg", sha: "s1" }], synced)).toEqual([
    { kind: "detach", name: "Mark.svg" },
  ]);
  const detached = recordOf({
    files: { "Mark.svg": { detached: true, sha: "s1", url: MARK.url } },
    removed: [],
  });
  expect(planSync([], [{ name: "Mark.svg", sha: "s1" }], detached)).toEqual([]);
});

it("takes a same-named file already in the folder as the logo", () => {
  expect(
    planSync([MARK], [{ name: "Mark.svg", sha: "mine" }], EMPTY_RECORD)
  ).toEqual([{ kind: "upload", name: "Mark.svg", url: MARK.url }]);
});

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
