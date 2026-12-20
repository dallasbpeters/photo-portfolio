import { afterEach, describe, expect, it, vi } from "vitest";
import {
  accountsOf,
  clientConnect,
  connectUrl,
  disconnect,
  readOutcome,
  zernioPost,
} from "../../../api/_lib/socialPosts";

const answer = (body: unknown, ok = true) =>
  vi.fn(
    async () =>
      ({
        json: async () => body,
        ok,
        status: ok ? 200 : 400,
      }) as unknown as Response
  );

/** A fetch that answers each path with its own body. */
const byPath = (bodies: Record<string, unknown>) =>
  vi.fn((url: RequestInfo | URL) => {
    const path = new URL(String(url)).pathname.replace("/api/v1", "");
    const body = bodies[path];
    return Promise.resolve({
      json: async () => body ?? { error: "not found" },
      ok: body !== undefined,
      status: body === undefined ? 404 : 200,
    } as unknown as Response);
  });

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Zernio answers", () => {
  it("reads a post that went out, with its link", () => {
    expect(
      readOutcome({
        post: {
          _id: "p1",
          platforms: [
            { platformPostUrl: "https://x.com/p/1", status: "published" },
          ],
          status: "published",
        },
      })
    ).toEqual({
      error: null,
      postUrl: "https://x.com/p/1",
      providerId: "p1",
      status: "posted",
    });
  });

  it("reads a scheduled post, a refused one, and a refused request", () => {
    expect(
      readOutcome({ post: { _id: "s1", status: "scheduled" } }).status
    ).toBe("scheduled");
    expect(
      readOutcome({
        post: {
          _id: "e1",
          platforms: [{ errorMessage: "Token expired", status: "failed" }],
          status: "failed",
        },
      })
    ).toMatchObject({ error: "Token expired", status: "error" });
    expect(readOutcome({ error: "Duplicate content" })).toMatchObject({
      error: "Duplicate content",
      status: "error",
    });
  });

  it("asks for a pin on its board, now or at a time", () => {
    const request = {
      accountId: "acc",
      boardId: "board-1",
      caption: "Hi",
      frameId: "frame-1",
      imageUrl: "https://x.public.blob.vercel-storage.com/a.png",
      kind: "pinterest-pin" as const,
      network: "pinterest",
      pinBoardId: "b9",
      scheduledFor: null,
    };
    expect(zernioPost(request)).toEqual({
      content: "Hi",
      mediaItems: [{ type: "image", url: request.imageUrl }],
      platforms: [
        {
          accountId: "acc",
          platform: "pinterest",
          platformSpecificData: { boardId: "b9" },
        },
      ],
      publishNow: true,
    });
    expect(
      zernioPost({ ...request, scheduledFor: "2026-12-01T09:30:00.000Z" })
        .scheduledFor
    ).toBe("2026-12-01T09:30:00.000Z");
  });

  it("lists one profile's active accounts this app can post to", async () => {
    vi.stubEnv("ZERNIO_API_KEY", "key");
    const fetcher = answer({
      accounts: [
        { _id: "a1", displayName: "Viaskai", platform: "linkedin" },
        { _id: "a2", platform: "youtube" },
        { _id: "a3", isActive: false, platform: "twitter" },
        { _id: "a4", platform: "pinterest", username: "viaskai" },
      ],
    });
    expect(await accountsOf("prof1", fetcher)).toEqual([
      { id: "a1", name: "Viaskai", network: "linkedin" },
      { id: "a4", name: "viaskai", network: "pinterest" },
    ]);
    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://zernio.com/api/v1/accounts?profileId=prof1");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer key"
    );
  });

  it("asks for a sign-in page that returns to the page asked", async () => {
    vi.stubEnv("ZERNIO_API_KEY", "key");
    const fetcher = answer({ authUrl: "https://zernio.com/auth/x" });
    expect(
      await connectUrl("prof1", "instagram", "https://site.test/back", fetcher)
    ).toEqual({ authUrl: "https://zernio.com/auth/x" });
    const [url] = fetcher.mock.calls[0] as unknown as [string];
    const asked = new URL(url);
    expect(asked.pathname).toBe("/api/v1/connect/instagram");
    expect(asked.searchParams.get("profileId")).toBe("prof1");
    expect(asked.searchParams.get("redirect_url")).toBe(
      "https://site.test/back"
    );
    expect(await connectUrl("prof1", "myspace", "x", fetcher)).toMatchObject({
      status: 400,
    });
  });

  it("disconnects only an account of the kit's own profile", async () => {
    vi.stubEnv("ZERNIO_API_KEY", "key");
    const fetcher = byPath({
      "/accounts": { accounts: [{ _id: "a1", platform: "linkedin" }] },
      "/accounts/a1": { message: "ok" },
    });
    expect(await disconnect("prof1", "other", fetcher)).toMatchObject({
      status: 404,
    });
    expect(await disconnect("prof1", "a1", fetcher)).toEqual({ ok: true });
  });

  it("turns a client link that isn't one away before asking the database", async () => {
    vi.stubEnv("ZERNIO_API_KEY", "key");
    const db = {} as Parameters<typeof clientConnect>[0];
    expect(
      await clientConnect(db, "short", undefined, "https://site.test")
    ).toEqual({ error: "This link isn't available", status: 404 });
  });
});

describe("sending a video", () => {
  const base = {
    accountId: "acc",
    boardId: "board-1",
    caption: "Hi",
    frameId: "frame-1",
    imageUrl: "https://x.public.blob.vercel-storage.com/a.mp4",
    scheduledFor: null,
  };

  it("sends a TikTok as a video with TikTok's settings", () => {
    expect(
      zernioPost({
        ...base,
        kind: "tiktok-post",
        network: "tiktok",
        tiktok: {
          allowComment: true,
          allowDuet: false,
          allowStitch: false,
          madeWithAi: true,
          privacy: "PUBLIC_TO_EVERYONE",
        },
      })
    ).toEqual({
      content: "Hi",
      mediaItems: [{ type: "video", url: base.imageUrl }],
      platforms: [
        {
          accountId: "acc",
          platform: "tiktok",
          platformSpecificData: {
            tiktokSettings: {
              allow_comment: true,
              allow_duet: false,
              allow_stitch: false,
              content_preview_confirmed: true,
              express_consent_given: true,
              privacy_level: "PUBLIC_TO_EVERYONE",
              video_made_with_ai: true,
            },
          },
        },
      ],
      publishNow: true,
    });
  });

  it("sends a Story as a video with no caption", () => {
    expect(
      zernioPost({ ...base, kind: "instagram-story", network: "instagram" })
    ).toMatchObject({
      content: "",
      mediaItems: [{ type: "video" }],
      platforms: [{ platformSpecificData: { contentType: "story" } }],
    });
  });
});
