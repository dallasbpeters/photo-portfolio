import { expect, it } from "vitest";
import type { GuidePost } from "../../../../config/guideSocialPosts.js";
import { videoWord } from "../../../../src/components/socialPosts/PostToAccount";

const ZOOM = /picture with a slow zoom/;
const NO_CLIP = /no shot has its clip/;
const LEFT_OUT = /1 shot has no clip yet and is left out/;

const story = (shots: GuidePost["shots"]): GuidePost => ({
  boardId: "b",
  frameId: "f",
  platform: "instagram-story",
  shots,
});
const shot = (clip?: string) => ({
  duration: "5" as const,
  frameId: "f",
  id: Math.random().toString(36).slice(2),
  model: "m",
  prompt: "p",
  ...(clip ? { clip } : {}),
});

it("says a video post with no clips goes out as its picture", () => {
  expect(videoWord(story(undefined))).toMatch(ZOOM);
  expect(videoWord(story([shot()]))).toMatch(NO_CLIP);
});

it("says how many clips go out, and which are left out", () => {
  expect(videoWord(story([shot("https://x/a.mp4")]))).toBe(
    "Goes out as video: 1 clip with the words on top."
  );
  expect(videoWord(story([shot("https://x/a.mp4"), shot()]))).toMatch(LEFT_OUT);
});
