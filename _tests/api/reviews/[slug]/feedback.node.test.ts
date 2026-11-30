import { beforeEach, describe, expect, it, vi } from "vitest";
import { reviewActivityNotice } from "../../../../api/_lib/reviewActivity.js";

/**
 * A client's comments and decisions on a review tell the owner (push, email,
 * the activity bell). The designer's own don't, and a client working through
 * a review in one sitting is grouped into one notice an hour.
 */

const notify =
  vi.fn<
    (sql: unknown, notice: Record<string, unknown>) => Promise<string | null>
  >();
vi.mock("../../../../api/_lib/notify.js", () => ({ notify }));

const getBearerUser = vi.fn<() => { email: string } | null>(() => null);
vi.mock("../../../../api/_lib/auth.js", () => ({ getBearerUser }));

const REVIEW_ID = "8aead344-8338-4603-874a-c7328c8a704f";
const doc = {
  screens: [
    {
      id: "s1",
      pins: [
        { id: "p1", text: "One", x: 0.1, y: 0.1 },
        { id: "p2", text: "Two", x: 0.2, y: 0.2 },
      ],
      title: "Login",
    },
  ],
};
const row = {
  doc,
  id: REVIEW_ID,
  slug: "pretext",
  status: "published",
  title: "Pretex[t]",
};
const sql = (strings: TemplateStringsArray) =>
  Promise.resolve(strings.join("?").includes("SELECT") ? [row] : []);
vi.mock("../../../../api/_lib/db.js", () => ({ getSql: () => sql }));

const handler = (await import("../../../../api/reviews/[slug]/feedback.js"))
  .default;

const call = async (
  method: string,
  body: Record<string, unknown>
): Promise<number> => {
  let status = 200;
  const res = {
    end: () => res,
    json: () => res,
    setHeader: () => res,
    status: (s: number) => {
      status = s;
      return res;
    },
  };
  await handler(
    {
      body: JSON.stringify(body),
      headers: {},
      method,
      query: { slug: "pretext" },
    } as never,
    res as never
  );
  return status;
};

beforeEach(() => {
  notify.mockReset();
  notify.mockResolvedValue("a1");
  getBearerUser.mockReturnValue(null);
});

describe("review feedback notifications", () => {
  it("tells the owner when the client comments", async () => {
    expect(await call("POST", { author: "Vin", body: "Love the blue" })).toBe(
      201
    );
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(
      sql,
      expect.objectContaining({
        body: "“Love the blue”",
        email: true,
        kind: "review.feedback",
        subjectId: REVIEW_ID,
        subjectType: "review",
        title: "Vin is leaving feedback on “Pretex[t]”",
        url: "/admin/reviews/pretext",
      })
    );
  });

  it("tells the owner when the client decides on a note", async () => {
    expect(
      await call("PUT", { by: "Vin", pinId: "p2", status: "accepted" })
    ).toBe(200);
    expect(notify).toHaveBeenCalledWith(
      sql,
      expect.objectContaining({ body: "Marked note 2 Accepted." })
    );
  });

  it("stays quiet for the designer's own comments and decisions", async () => {
    getBearerUser.mockReturnValue({ email: "owner@example.com" });
    await call("POST", { body: "Noted" });
    await call("PUT", { pinId: "p1", status: "not-doing" });
    expect(notify).not.toHaveBeenCalled();
  });

  it("still saves the comment when notifying fails", async () => {
    notify.mockRejectedValue(new Error("down"));
    expect(await call("POST", { author: "Vin", body: "Hi" })).toBe(201);
  });
});

describe("reviewActivityNotice", () => {
  const review = { id: REVIEW_ID, slug: "pretext", title: "Pretex[t]" };
  const comment = { body: "x", type: "comment" as const };

  it("groups a sitting into one notice per review per hour", () => {
    const at = (iso: string) =>
      reviewActivityNotice({
        action: comment,
        by: "Vin",
        now: new Date(iso),
        review,
      }).dedupeKey;
    expect(at("2026-11-30T10:05:00Z")).toBe(at("2026-11-30T10:55:00Z"));
    expect(at("2026-11-30T10:55:00Z")).not.toBe(at("2026-11-30T11:05:00Z"));
  });

  it("describes a drawing with no text", () => {
    expect(
      reviewActivityNotice({
        action: { body: "  ", type: "comment" },
        by: "",
        review,
      })
    ).toMatchObject({
      body: "Drew on a screen.",
      title: "Your client is leaving feedback on “Pretex[t]”",
    });
  });
});
