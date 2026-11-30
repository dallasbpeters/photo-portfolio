import { describe, expect, it } from "vitest";
import {
  cleanPostRequest,
  SOCIAL_NETWORKS,
  sizesForNetwork,
} from "../../config/socialPost";

const URL = "https://abc123.public.blob.vercel-storage.com/boards/packs/a.png";
const NOW = Date.parse("2026-11-30T12:00:00Z");

describe("posting to social accounts", () => {
  it("gives every network a default size it really has", () => {
    for (const network of SOCIAL_NETWORKS) {
      const ids = sizesForNetwork(network).map((s) => s.id);
      expect(ids, network.id).toContain(network.defaultSize);
    }
  });

  it("keeps pictures in the site's store at a size their network has", () => {
    const out = cleanPostRequest(
      {
        caption: " Spring prints ",
        items: [
          {
            accountId: "a1",
            imageUrl: URL,
            network: "instagram",
            sizeId: "ig-portrait",
          },
          {
            accountId: "a1",
            imageUrl: URL,
            network: "instagram",
            sizeId: "ig-square",
          },
          { imageUrl: URL, network: "instagram", sizeId: "ig-square" },
          {
            accountId: "a2",
            imageUrl: URL,
            network: "twitter",
            sizeId: "ig-portrait",
          },
          {
            accountId: "a3",
            imageUrl: "https://evil.example/a.png",
            network: "linkedin",
            sizeId: "li-post",
          },
          { accountId: "a4", imageUrl: URL, network: "myspace", sizeId: "pin" },
        ],
      },
      NOW
    );
    expect(out).toEqual({
      caption: "Spring prints",
      items: [
        {
          accountId: "a1",
          imageUrl: URL,
          network: "instagram",
          sizeId: "ig-portrait",
        },
      ],
      scheduledFor: null,
    });
  });

  it("refuses a caption longer than a picked network takes", () => {
    const out = cleanPostRequest(
      {
        caption: "x".repeat(281),
        items: [
          {
            accountId: "a2",
            imageUrl: URL,
            network: "twitter",
            sizeId: "x-post",
          },
        ],
      },
      NOW
    );
    expect(out).toEqual({
      error: "The caption is longer than X allows (280).",
    });
  });

  it("schedules a future time, posts a past one now, refuses a bad one", () => {
    const item = {
      accountId: "p1",
      boardId: "b1",
      imageUrl: URL,
      network: "pinterest",
      sizeId: "pin",
    };
    const later = cleanPostRequest(
      { items: [item], scheduledFor: "2026-12-01T09:30:00Z" },
      NOW
    );
    expect("scheduledFor" in later && later.scheduledFor).toBe(
      "2026-12-01T09:30:00.000Z"
    );
    const past = cleanPostRequest(
      { items: [item], scheduledFor: "2026-11-01T09:30:00Z" },
      NOW
    );
    expect("scheduledFor" in past && past.scheduledFor).toBeNull();
    expect(
      cleanPostRequest({ items: [item], scheduledFor: "soon" }, NOW)
    ).toHaveProperty("error");
    expect(cleanPostRequest({ items: [] }, NOW)).toEqual({
      error: "Pick at least one linked account.",
    });
  });

  it("needs a board for a pin", () => {
    const out = cleanPostRequest(
      {
        items: [
          {
            accountId: "p1",
            imageUrl: URL,
            network: "pinterest",
            sizeId: "pin",
          },
        ],
      },
      NOW
    );
    expect(out).toEqual({ error: "Pick a Pinterest board for the pin." });
  });
});
