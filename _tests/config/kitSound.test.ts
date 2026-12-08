import { expect, it } from "vitest";
import { cleanKitSounds, MAX_SOUNDS } from "../../config/kitSound";
import {
  AUDIO_ACCEPT,
  isAudioUploadType,
  UPLOAD_ACCEPT,
  uploadTypeOf,
} from "../../config/uploads";

it("keeps https addresses only, each once, with a label", () => {
  expect(
    cleanKitSounds([
      { credit: " Envato ", label: " Drive ", url: "https://a.test/d.mp3" },
      { label: "Again", url: "https://a.test/d.mp3" },
      { label: "Bad", url: "javascript:alert(1)" },
      { label: "Plain", url: "http://a.test/plain.mp3" },
      { url: "https://a.test/untitled.wav" },
      "nonsense",
    ])
  ).toEqual([
    { credit: "Envato", label: "Drive", url: "https://a.test/d.mp3" },
    { credit: "", label: "Track", url: "https://a.test/untitled.wav" },
  ]);
});

it("holds 40 tracks at most", () => {
  const many = Array.from({ length: 50 }, (_, i) => ({
    label: `T${i}`,
    url: `https://a.test/${i}.mp3`,
  }));
  expect(cleanKitSounds(many)).toHaveLength(MAX_SOUNDS);
});

it("knows audio files, and keeps them out of picture pickers", () => {
  expect(uploadTypeOf({ name: "song.MP3", type: "" })).toBe("audio/mpeg");
  expect(isAudioUploadType("audio/x-m4a")).toBe(true);
  expect(isAudioUploadType("image/png")).toBe(false);
  expect(AUDIO_ACCEPT).toContain(".mp3");
  expect(UPLOAD_ACCEPT).not.toContain(".mp3");
  expect(UPLOAD_ACCEPT).not.toContain("audio/");
});
