import { describe, expect, it } from "vitest";
import { reviewUpdateEmail } from "../../../api/_lib/reviewEmail.js";
import { sanitizeReviewDoc } from "../../../config/review.js";
import {
  cleanFeedback,
  type ReviewFeedback,
} from "../../../config/reviewFeedback.js";
import { reviewUpdate } from "../../../config/reviewUpdate.js";

/** The follow-up email: replies and resolved comments since the last one. */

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
  ],
});

const fb = (over: Partial<ReviewFeedback> & { id: string }): ReviewFeedback =>
  cleanFeedback({
    author: "Vin",
    body: "x",
    marks: [],
    ...over,
  }) as ReviewFeedback;

const feedback = [
  fb({
    body: "Can the [ai] be serif?",
    createdAt: "2026-11-29T10:00:00Z",
    id: "c1",
    pinId: "p1",
  }),
  fb({
    author: "Dallas",
    body: "Yes, trying Fraunces.",
    createdAt: "2026-11-30T10:00:00Z",
    fromDesigner: true,
    id: "r1",
    pinId: "p1",
  }),
  fb({
    author: "Dallas",
    body: "Old reply",
    createdAt: "2026-11-20T10:00:00Z",
    fromDesigner: true,
    id: "r0",
    pinId: "p2",
  }),
  fb({
    body: "Keep lowercase",
    createdAt: "2026-11-29T11:00:00Z",
    id: "c2",
    pinId: "p2",
    resolved: true,
    resolvedAt: "2026-11-30T12:00:00Z",
  }),
  fb({
    body: "Old one",
    createdAt: "2026-11-10T11:00:00Z",
    id: "c3",
    resolved: true,
    resolvedAt: "2026-11-15T12:00:00Z",
  }),
];

describe("reviewUpdate", () => {
  const update = reviewUpdate({
    doc,
    feedback,
    since: "2026-11-25T00:00:00.000Z",
  });

  it("lists only replies since the last email, with the comment they answer", () => {
    expect(update.replies).toEqual([
      {
        comment: "Can the [ai] be serif?",
        label: "Note 1 · Login",
        reply: "Yes, trying Fraunces.",
      },
    ]);
  });

  it("lists comments resolved since the last email", () => {
    expect(update.resolved).toEqual([
      { comment: "Keep lowercase", label: "Note 2 · Login", reply: "" },
    ]);
  });

  it("covers everything when nothing was sent yet", () => {
    const all = reviewUpdate({ doc, feedback, since: null });
    expect(all.replies).toHaveLength(2);
    expect(all.resolved).toHaveLength(2);
  });

  it("only the server marks a designer's reply", () => {
    expect(
      cleanFeedback({ body: "hi", fromDesigner: "yes" })?.fromDesigner
    ).toBeUndefined();
  });

  it("renders the email with the client's comment quoted", () => {
    const mail = reviewUpdateEmail({
      brand: {
        domain: "dallaspeters.com",
        key: "dallas",
        ownerName: "Dallas Peters",
        tagline: "",
      },
      note: "",
      ownerName: "Dallas",
      review: { clientName: "Vin Gokhale", doc, title: "Pretex[t]" } as never,
      update,
      url: "https://dallaspeters.com/review/pretext",
    });
    expect(mail.subject).toBe("Update on your comments: Pretex[t]");
    expect(mail.html).toContain("Hi Vin,");
    expect(mail.html).toContain(
      "1 reply to your comments and 1 comment marked resolved"
    );
    expect(mail.html).toContain("Can the [ai] be serif?");
    expect(mail.text).toContain("> Keep lowercase");
  });
});
