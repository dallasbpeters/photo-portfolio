import { describe, expect, it } from "vitest";
import { type ReviewDoc, sanitizeReviewDoc } from "../../config/review.js";
import { cleanDecision, decisionsOf } from "../../config/reviewDecision.js";
import {
  reviewExportName,
  reviewExportRows,
} from "../../config/reviewExport.js";
import type { ReviewFeedback } from "../../config/reviewFeedback.js";

const pin = (id: string, kind: string, title: string) => ({
  body: `Body of ${title}.`,
  id,
  kind,
  title,
  x: 0.5,
  y: 0.5,
});

const doc = sanitizeReviewDoc({
  screens: [
    {
      id: "s1",
      pins: [pin("p1", "issue", "Low contrast"), pin("p2", "praise", "Nice")],
      title: "Home",
    },
    { id: "s2", pins: [pin("p3", "suggestion", "Tidy")], title: "" },
  ],
}) as ReviewDoc;

const comment = (pinId: string, body: string): ReviewFeedback => ({
  author: "Vin",
  body,
  createdAt: "2026-11-20T00:00:00.000Z",
  id: `c-${body}`,
  marks: [],
  pinId,
  resolved: false,
  screenId: "s1",
  x: null,
  y: null,
});

describe("reviewExportRows", () => {
  it("numbers notes across screens, as the page does", () => {
    const rows = reviewExportRows({
      decisions: {},
      doc,
      feedback: [],
      pageUrl: "https://x.test/review/a",
    });
    expect(rows.map((r) => [r.n, r.screen, r.title])).toEqual([
      [1, "Home", "Low contrast"],
      [2, "Home", "Nice"],
      [3, "Screen", "Tidy"],
    ]);
    expect(rows[0]?.priority).toBe("Must fix");
    expect(rows[1]?.priority).toBe("");
    expect(rows[2]?.priority).toBe("Consider later");
    expect(rows[0]?.link).toBe("https://x.test/review/a#note-p1");
  });

  it("carries each note's decision and only its own comments", () => {
    const rows = reviewExportRows({
      decisions: {
        p1: {
          at: "2026-11-21T00:00:00.000Z",
          by: "Jaafar",
          status: "accepted",
        },
        p3: { at: "2026-11-21T00:00:00.000Z", by: "Vin", status: "not-doing" },
      },
      doc,
      feedback: [comment("p1", "On it"), comment("", "General")],
      pageUrl: "",
    });
    expect(rows[0]).toMatchObject({
      comments: "Vin: On it",
      decidedBy: "Jaafar",
      status: "Accepted",
    });
    expect(rows[1]?.comments).toBe("");
    expect(rows[2]?.status).toBe("Not doing");
  });
});

describe("decisions", () => {
  it("keep only real statuses and safe note ids", () => {
    expect(cleanDecision({ status: "maybe" })).toBeNull();
    expect(
      decisionsOf({
        decisions: {
          "bad id!": { status: "accepted" },
          p1: { by: "", status: "accepted" },
          p2: { status: "nope" },
        },
      })
    ).toEqual({
      p1: expect.objectContaining({ by: "Client", status: "accepted" }),
    });
    expect(decisionsOf({ decisions: [] })).toEqual({});
  });
});

describe("reviewExportName", () => {
  it("makes a file name from the title", () => {
    expect(reviewExportName("Pretext UX audit!")).toBe(
      "pretext-ux-audit-notes.xlsx"
    );
    expect(reviewExportName("  ")).toBe("review-notes.xlsx");
  });
});
