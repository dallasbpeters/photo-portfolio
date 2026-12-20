import { expect, it } from "vitest";
import { REVIEW_TOOLS } from "../../../api/_lib/mcpReviewTools.js";

const pin = (id: string, title: string) => ({
  body: `${title} in detail.`,
  id,
  kind: "recommendation",
  title,
  x: 0.5,
  y: 0.5,
});

const row = {
  brand_kit_id: null,
  client_name: "Pretext",
  created_at: "2026-12-01T00:00:00Z",
  doc: {
    decisions: {
      a: { at: "2026-12-02T00:00:00Z", by: "Vin", status: "accepted" },
      b: { at: "2026-12-02T00:00:00Z", by: "Vin", status: "not-doing" },
    },
    feedback: [
      {
        author: "Vin",
        body: "Yes, do this first.",
        createdAt: "2026-12-02T00:00:00Z",
        id: "f1",
        marks: [],
        pinId: "a",
        resolved: false,
        screenId: "s1",
      },
    ],
    screens: [
      {
        id: "s1",
        image: null,
        marks: [],
        note: "",
        pins: [
          pin("a", "Shorter hero"),
          pin("b", "Drop the carousel"),
          pin("c", "Bigger type"),
        ],
        sourceUrl: "https://pretext.example/",
        title: "Home",
        viewport: "desktop",
      },
    ],
  },
  id: "00000000-0000-4000-8000-000000000001",
  slug: "pretext",
  status: "published",
  title: "Pretext review",
  updated_at: "2026-12-02T00:00:00Z",
};

const sql = Object.assign(() => Promise.resolve([row]), {
  unsafe: (s: string) => s,
});

it("reads a review's notes, and keeps only the accepted ones when asked", async () => {
  const [tool] = REVIEW_TOOLS;
  const out = (await tool?.run({ decision: "accepted", review: "pretext" }, {
    sql,
  } as never)) as {
    screens: {
      notes: {
        comments: { by: string; text: string }[];
        decision: { by: string; status: string } | null;
        number: number;
        text: string;
        title: string;
      }[];
      screen: string;
    }[];
  };
  expect(out.screens).toHaveLength(1);
  const [note] = out.screens[0]?.notes ?? [];
  expect(out.screens[0]?.notes).toHaveLength(1);
  expect(note?.number).toBe(1);
  expect(note?.title).toBe("Shorter hero");
  expect(note?.text).toContain("Shorter hero in detail.");
  expect(note?.decision).toMatchObject({ by: "Vin", status: "accepted" });
  expect(note?.comments).toEqual([
    expect.objectContaining({ by: "Vin", text: "Yes, do this first." }),
  ]);
});
