import { afterEach, describe, expect, it, vi } from "vitest";
import {
  linkedAccounts,
  pinBoards,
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
            {
              platform: "twitter",
              platformPostUrl: "https://x.com/p/1",
              status: "published",
            },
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
    const item = {
      accountId: "acc",
      boardId: "b9",
      imageUrl: "https://x.public.blob.vercel-storage.com/a.png",
      network: "pinterest",
      sizeId: "pin",
    };
    expect(zernioPost(item, "Hi", null)).toEqual({
      content: "Hi",
      mediaItems: [{ type: "image", url: item.imageUrl }],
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
      zernioPost(item, "Hi", "2026-12-01T09:30:00.000Z").scheduledFor
    ).toBe("2026-12-01T09:30:00.000Z");
  });

  it("says posting is not set up without a key", async () => {
    vi.stubEnv("ZERNIO_API_KEY", "");
    const fetcher = answer({});
    expect(await linkedAccounts(fetcher)).toEqual({
      accounts: [],
      configured: false,
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("lists the active accounts this app can post to, by name", async () => {
    vi.stubEnv("ZERNIO_API_KEY", "key");
    const fetcher = answer({
      accounts: [
        {
          _id: "a1",
          displayName: "Viaskai",
          isActive: true,
          platform: "linkedin",
        },
        { _id: "a2", isActive: true, platform: "youtube" },
        { _id: "a3", isActive: false, platform: "twitter" },
        { _id: "a4", platform: "pinterest", username: "viaskai" },
      ],
    });
    expect(await linkedAccounts(fetcher)).toEqual({
      accounts: [
        { id: "a1", name: "Viaskai", network: "linkedin" },
        { id: "a4", name: "viaskai", network: "pinterest" },
      ],
      configured: true,
    });
    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://zernio.com/api/v1/accounts");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer key"
    );
  });

  it("reads a Pinterest account's boards, and refuses an id that isn't one", async () => {
    vi.stubEnv("ZERNIO_API_KEY", "key");
    const fetcher = answer({ boards: [{ id: "b1", name: "Prints" }] });
    expect(await pinBoards("a4", fetcher)).toEqual([
      { id: "b1", name: "Prints" },
    ]);
    const [url] = fetcher.mock.calls[0] as unknown as [string];
    expect(url).toBe("https://zernio.com/api/v1/accounts/a4/pinterest-boards");
    expect(await pinBoards("../x", fetcher)).toEqual([]);
  });
});
