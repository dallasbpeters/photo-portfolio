import { expect, it } from "vitest";
import { cleanGuidePosts } from "../../config/guideSocialPosts";
import { cleanPostShots, MAX_SHOTS, newShot } from "../../config/postShots";

/** A video post's shots, as stored. */

it("keeps a valid shot and fills in what it lacks", () => {
  expect(cleanPostShots([{ frameId: "f1", id: "s1" }])).toEqual([
    { duration: "5", frameId: "f1", id: "s1", model: "auto", prompt: "" },
  ]);
});

it("keeps only an https clip, each id once, and no more than the limit", () => {
  const many = Array.from({ length: MAX_SHOTS + 2 }, (_, i) => ({
    clip: i === 0 ? "http://x.test/a.mp4" : "https://x.test/a.mp4",
    frameId: "f1",
    id: i === 1 ? "s0" : `s${i}`,
  }));
  const shots = cleanPostShots(many);
  expect(shots).toHaveLength(MAX_SHOTS);
  expect(shots[0]?.clip).toBeUndefined();
  expect(new Set(shots.map((s) => s.id)).size).toBe(MAX_SHOTS);
});

it("keeps shots on a video post only", () => {
  const shot = newShot("f1");
  const [story, photo] = cleanGuidePosts([
    { boardId: "b1", frameId: "f1", platform: "tiktok-post", shots: [shot] },
    { boardId: "b1", frameId: "f2", platform: "instagram-post", shots: [shot] },
  ]);
  expect(story?.shots?.[0]?.id).toBe(shot.id);
  expect(photo?.shots).toBeUndefined();
});

it("keeps a brand image a shot starts from, https only", () => {
  const [kept, dropped] = cleanPostShots([
    { frameId: "f1", id: "s1", imageUrl: "https://x.test/brand.jpg" },
    { frameId: "f1", id: "s2", imageUrl: "javascript:alert(1)" },
  ]);
  expect(kept?.imageUrl).toBe("https://x.test/brand.jpg");
  expect(dropped?.imageUrl).toBeUndefined();
});
