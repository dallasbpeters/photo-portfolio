import { describe, expect, it } from "vitest";
import { GUIDE_PLATFORMS } from "../../config/guideSocialPosts";
import {
  cleanHandDone,
  cleanPhotoRequest,
  cleanPostRequest,
  HAND_STEPS,
  networkForKind,
  SOCIAL_NETWORKS,
} from "../../config/socialPost";

const URL = "https://abc123.public.blob.vercel-storage.com/boards/packs/a.png";
const NOW = Date.parse("2026-11-30T12:00:00Z");
const POST = {
  accountId: "acc1",
  boardId: "board-1",
  caption: " Spring prints ",
  frameId: "frame-1",
  imageUrl: URL,
  kind: "instagram-post",
};

describe("posting a kit's posts", () => {
  it("gives every network a kind of post the Social posts page has", () => {
    for (const network of SOCIAL_NETWORKS) {
      expect(Object.hasOwn(GUIDE_PLATFORMS, network.kind), network.id).toBe(
        true
      );
    }
    expect(networkForKind("facebook-cover")).toBeUndefined();
  });

  it("keeps a post to one account, on the network its kind goes out on", () => {
    expect(cleanPostRequest(POST, NOW)).toEqual({
      accountId: "acc1",
      boardId: "board-1",
      caption: "Spring prints",
      frameId: "frame-1",
      imageUrl: URL,
      kind: "instagram-post",
      network: "instagram",
      scheduledFor: null,
    });
  });

  it("refuses what can't be posted", () => {
    expect(cleanPostRequest({ ...POST, kind: "linkedin-banner" }, NOW)).toEqual(
      {
        error: "This kind of post can't be posted from here.",
      }
    );
    expect(cleanPostRequest({ ...POST, accountId: "../x" }, NOW)).toEqual({
      error: "Pick an account to post to.",
    });
    expect(
      cleanPostRequest({ ...POST, imageUrl: "https://evil.example/a.png" }, NOW)
    ).toEqual({ error: "The picture isn't in the site's store." });
    expect(
      cleanPostRequest(
        { ...POST, caption: "x".repeat(281), kind: "x-post" },
        NOW
      )
    ).toEqual({ error: "The caption is longer than X allows (280)." });
    expect(cleanPostRequest({ ...POST, kind: "pinterest-pin" }, NOW)).toEqual({
      error: "Pick a Pinterest board for the pin.",
    });
  });

  it("schedules a future time, posts a past one now, refuses a bad one", () => {
    const later = cleanPostRequest(
      { ...POST, scheduledFor: "2026-12-01T09:30:00Z" },
      NOW
    );
    expect("scheduledFor" in later && later.scheduledFor).toBe(
      "2026-12-01T09:30:00.000Z"
    );
    const past = cleanPostRequest(
      { ...POST, scheduledFor: "2026-11-01T09:30:00Z" },
      NOW
    );
    expect("scheduledFor" in past && past.scheduledFor).toBeNull();
    expect(
      cleanPostRequest({ ...POST, scheduledFor: "soon" }, NOW)
    ).toHaveProperty("error");
  });
});

describe("profile pictures", () => {
  it("sends a Google Business photo only as a cover, profile or logo", () => {
    const photo = {
      accountId: "g1",
      boardId: "board-1",
      category: "COVER",
      frameId: "frame-1",
      imageUrl: URL,
    };
    expect(cleanPhotoRequest(photo)).toEqual(photo);
    expect(cleanPhotoRequest({ ...photo, category: "MENU" })).toEqual({
      error: "Pick Cover, Profile or Logo.",
    });
  });

  it("gives hand steps only for kinds no app can set, never for a post", () => {
    for (const kind of Object.keys(HAND_STEPS)) {
      expect(networkForKind(kind), kind).toBeUndefined();
      expect(Object.hasOwn(GUIDE_PLATFORMS, kind), kind).toBe(true);
    }
    expect(
      cleanHandDone({
        boardId: "board-1",
        frameId: "frame-1",
        kind: "linkedin-banner",
      })
    ).toEqual({
      boardId: "board-1",
      frameId: "frame-1",
      kind: "linkedin-banner",
      network: "linkedin",
    });
    expect(
      cleanHandDone({ boardId: "b", frameId: "f", kind: "instagram-post" })
    ).toEqual({ error: "This kind of picture isn't set by hand." });
  });
});

describe("posting a video to TikTok", () => {
  const TIKTOK = {
    ...POST,
    imageUrl: URL.replace("a.png", "a.mp4"),
    kind: "tiktok-post",
    tiktok: { consent: true, privacy: "SELF_ONLY" },
  };

  it("takes TikTok's choices, off unless ticked", () => {
    const request = cleanPostRequest(TIKTOK, NOW);
    expect(request).toMatchObject({
      network: "tiktok",
      tiktok: {
        allowComment: false,
        allowDuet: false,
        allowStitch: false,
        madeWithAi: false,
        privacy: "SELF_ONLY",
      },
    });
  });

  it("refuses a TikTok with no privacy chosen or no agreement to its terms", () => {
    for (const tiktok of [
      undefined,
      { consent: true },
      { consent: false, privacy: "SELF_ONLY" },
      { consent: true, privacy: "EVERYONE" },
    ]) {
      expect(cleanPostRequest({ ...TIKTOK, tiktok }, NOW)).toHaveProperty(
        "error"
      );
    }
  });

  it("posts a Story to the same Instagram account", () => {
    expect(
      cleanPostRequest({ ...POST, kind: "instagram-story" }, NOW)
    ).toMatchObject({ kind: "instagram-story", network: "instagram" });
  });
});
