import { describe, expect, it } from "vitest";
import { DEFAULT_REVIEW_DOC } from "../../config/review.js";
import { mergeAudit, sanitizeUxAudit } from "../../config/reviewAudit.js";
import { withoutAudit } from "../../config/reviewRedo.js";
import { cleanAuditTopic } from "../../config/reviewTopics.js";

describe("a deep audit's topic passes", () => {
  it("keep their points by priority and drop empty ones", () => {
    const topic = cleanAuditTopic(
      {
        points: [
          {
            detail: "Pills use color alone",
            priority: "must-fix",
            screens: ["Shortlist"],
            title: "Status pills",
          },
          { detail: "", title: "" },
          { detail: "x", priority: "nonsense", title: "Odd" },
        ],
        summary: "Mostly fine.",
      },
      "Color"
    );
    expect(topic?.points.map((p) => p.priority)).toEqual([
      "must-fix",
      "recommended",
    ]);
    expect(cleanAuditTopic({ points: [] }, "Color")).toBeNull();
  });

  it("become sections of the review, marked so a redo replaces them", () => {
    const audit = {
      ...sanitizeUxAudit({}, []),
      topics: [
        {
          points: [
            {
              detail: "Use #0f766e for actions only.",
              priority: "rule" as const,
              screens: [],
              title: "Action color",
            },
            {
              detail: "Add a label.",
              priority: "must-fix" as const,
              screens: ["Search"],
              title: "Color-only status",
            },
          ],
          summary: "Two jobs share one teal.",
          title: "Color",
        },
      ],
    };
    const merged = mergeAudit(DEFAULT_REVIEW_DOC, audit);
    const color = merged.sections.find((s) => s.title === "Color");
    expect(color?.fromAudit).toBe(true);
    const body = JSON.stringify(color?.body);
    expect(body).toContain("Must fix");
    expect(body).toContain("Seen on: Search.");
    expect(body.indexOf("Must fix")).toBeLessThan(body.indexOf("Rules"));
    expect(withoutAudit(merged).doc.sections).toHaveLength(0);
  });
});
