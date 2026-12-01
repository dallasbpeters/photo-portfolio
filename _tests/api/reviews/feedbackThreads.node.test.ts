import { describe, expect, it } from "vitest";
import { sanitizeReviewDoc } from "../../../config/review.js";
import type { ReviewFeedback } from "../../../config/reviewFeedback.js";
import {
  feedbackThreads,
  matchesFilter,
} from "../../../config/reviewFeedbackThreads.js";

/** The designer's view of what a client said: grouped by note, in order. */

const doc = sanitizeReviewDoc({
  screens: [
    {
      id: "s1",
      pins: [
        { id: "p1", title: "Logo", x: 0.1, y: 0.1 },
        { id: "p2", title: "Tagline", x: 0.2, y: 0.2 },
      ],
      title: "Login",
    },
    {
      id: "s2",
      pins: [{ id: "p3", title: "Warm white", x: 0.3, y: 0.3 }],
      title: "Home",
    },
  ],
});

const comment = (
  over: Partial<ReviewFeedback> & { id: string }
): ReviewFeedback => ({
  author: "Vin",
  body: "",
  createdAt: "2026-11-29T10:00:00.000Z",
  marks: [],
  pinId: "",
  resolved: false,
  screenId: "",
  x: null,
  y: null,
  ...over,
});

const threads = feedbackThreads({
  decisions: {
    p1: { at: "2026-11-29T09:00:00.000Z", by: "Vin", status: "accepted" },
    p3: { at: "2026-11-29T11:00:00.000Z", by: "Vin", status: "not-doing" },
  },
  doc,
  feedback: [
    comment({ body: "Keep it lowercase", id: "c1", pinId: "p3" }),
    comment({ body: "Love it", id: "c2", pinId: "p1", resolved: true }),
    comment({ body: "Overall nice", id: "c3", screenId: "s2" }),
    comment({ body: "Thanks!", id: "c4" }),
    comment({ body: "Old note", id: "c5", pinId: "gone" }),
  ],
});

describe("feedbackThreads", () => {
  it("groups by note in review order, then screens, then the review", () => {
    expect(threads.map((t) => [t.key, t.n, t.screenTitle])).toEqual([
      ["pin:p1", 1, "Login"],
      ["pin:p3", 3, "Home"],
      ["screen:s2", null, "Home"],
      ["review", null, "The review"],
    ]);
  });

  it("puts decisions and comments on the same note together", () => {
    const [, p3] = threads;
    expect(p3?.decision?.status).toBe("not-doing");
    expect(p3?.comments.map((c) => c.body)).toEqual(["Keep it lowercase"]);
    expect(p3?.noteTitle).toBe("Warm white");
    expect(p3?.latestAt).toBe("2026-11-29T11:00:00.000Z");
  });

  it("keeps comments on deleted notes, under the review", () => {
    expect(threads.at(-1)?.comments.map((c) => c.id)).toEqual(["c4", "c5"]);
  });

  it("filters", () => {
    const keys = (f: Parameters<typeof matchesFilter>[1]) =>
      threads.filter((t) => matchesFilter(t, f)).map((t) => t.key);
    expect(keys("unresolved")).toEqual(["pin:p3", "screen:s2", "review"]);
    expect(keys("decisions")).toEqual(["pin:p1", "pin:p3"]);
    expect(keys("comments")).toHaveLength(4);
  });
});
