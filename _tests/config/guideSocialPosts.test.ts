import { expect, it } from "vitest";
import { cleanGuidePosts, withPost } from "../../config/guideSocialPosts";

/** A post's sound track: kept on a video post, as an https address only. */

const TRACK = "https://blob.test/brand-sounds/k/drive.mp3";
const base = { boardId: "b1", frameId: "f1" };

it("keeps a track on a video post, and only there", () => {
  const [story, photo] = cleanGuidePosts([
    { ...base, platform: "instagram-story", sound: TRACK },
    { ...base, frameId: "f2", platform: "instagram-post", sound: TRACK },
  ]);
  expect(story?.sound).toBe(TRACK);
  expect(photo?.sound).toBeUndefined();
});

it("drops a track that isn't an https address", () => {
  const [post] = cleanGuidePosts([
    { ...base, platform: "tiktok-post", sound: "http://a.test/x.mp3" },
  ]);
  expect(post?.sound).toBeUndefined();
});

it("takes a track off when a post moves to a picture platform", () => {
  const story = { ...base, platform: "instagram-story" as const, sound: TRACK };
  const [moved] = withPost([story], story, {
    ...story,
    platform: "instagram-post",
  });
  expect(moved?.sound).toBeUndefined();
});
