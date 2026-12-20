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

it("moves only a post whose frame is gone, onto a free frame of its board", async () => {
  const { reconnectRefusal } = await import("../../config/guideSocialPosts.js");
  const lost = { boardId: "b1", frameId: "gone", platform: "instagram-story" };
  const other = { boardId: "b1", frameId: "f2", platform: "instagram-story" };
  const posts = [lost, other] as never;
  const frames = ["f2", "f3"];
  expect(reconnectRefusal(lost as never, "f3", frames, posts)).toBeNull();
  expect(reconnectRefusal(lost as never, "f2", frames, posts)).toContain(
    "Another post"
  );
  expect(reconnectRefusal(lost as never, "f9", frames, posts)).toContain(
    "isn't on"
  );
  expect(reconnectRefusal(other as never, "f3", frames, posts)).toContain(
    "still on"
  );
});
