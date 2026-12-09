import { expect, it } from "vitest";
import { readSent } from "../../../../../apps/unruly/src/lib/zernioSent";

/** What Zernio's answer says happened to a post. */

it("reads a published post with its link", () => {
  expect(
    readSent({
      post: {
        _id: "p1",
        platforms: [
          { platformPostUrl: "https://www.linkedin.com/feed/update/1" },
        ],
        status: "published",
      },
    })
  ).toEqual({
    error: null,
    postUrl: "https://www.linkedin.com/feed/update/1",
    providerId: "p1",
    status: "posted",
  });
});

it("reads a scheduled post, and one still on its way", () => {
  expect(readSent({ post: { _id: "p2", status: "scheduled" } }).status).toBe(
    "scheduled"
  );
  expect(readSent({ post: { _id: "p3", status: "publishing" } }).status).toBe(
    "pending"
  );
});

it("says why a post failed, or a refusal", () => {
  expect(
    readSent({
      post: {
        _id: "p4",
        platforms: [{ errorMessage: "Duplicate post" }],
        status: "failed",
      },
    })
  ).toMatchObject({ error: "Duplicate post", status: "failed" });
  expect(readSent({ error: "Account disconnected" })).toMatchObject({
    error: "Account disconnected",
    providerId: null,
    status: "failed",
  });
});
