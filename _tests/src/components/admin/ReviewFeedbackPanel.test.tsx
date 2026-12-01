import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sanitizeReviewDoc } from "../../../../config/review.js";
import type { ReviewRecord } from "../../../../src/services/reviewService";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The client's comments and decisions sit at the top of the review editor,
 * filter, and jump to the note on its screen.
 */

vi.mock("../../../../src/services/reviewService", () => ({
  reviewsApi: { update: vi.fn() },
}));
vi.mock("../../../../src/cms/PageEditor", () => ({ PageEditor: () => null }));
vi.mock("../../../../src/components/admin/ReviewSendPanel", () => ({
  ReviewSendPanel: () => null,
}));
vi.mock("../../../../src/hooks/useBrandKits", () => ({
  useBrandKits: () => ({ kits: [] }),
}));
vi.mock("../../../../src/theme/SiteSettingsProvider", () => ({
  useSiteSettings: () => ({ settings: { theme: { accent: "#7c7f01" } } }),
}));

const pin = (id: string, title: string, y: number) => ({
  id,
  kind: "issue",
  title,
  x: 0.5,
  y,
});

const PIXEL = "https://example.com/login.png";

const REVIEW = {
  brand: null,
  brandKitId: null,
  clientEmail: null,
  clientName: "Vin",
  createdAt: "2026-10-18T00:00:00Z",
  decisions: {
    p2: { at: "2026-11-29T09:00:00.000Z", by: "Vin", status: "accepted" },
  },
  doc: sanitizeReviewDoc({
    boardId: null,
    brief: "",
    briefCoverage: [],
    closing: "",
    concepts: [],
    intro: "",
    merge: null,
    screens: [
      {
        id: "s1",
        image: { height: 300, url: PIXEL, width: 400 },
        marks: [],
        pins: [pin("p1", "Logo", 0.2), pin("p2", "Tagline", 0.6)],
        sourceUrl: "",
        title: "Login",
      },
    ],
    sections: [],
    summary: "",
  }),
  feedback: [
    {
      author: "Vin",
      body: "Can the [ai] use the serif instead?",
      createdAt: "2026-11-29T10:00:00.000Z",
      id: "c1",
      marks: [],
      pinId: "p1",
      resolved: false,
      screenId: "s1",
      x: null,
      y: null,
    },
  ],
  hasPassword: false,
  id: "r1",
  sent: null,
  slug: "pretext",
  status: "published",
  title: "Pretext",
  updatedAt: "2026-10-18T00:00:00Z",
} as unknown as ReviewRecord;

const { ReviewEditor } = await import(
  "../../../../src/components/admin/ReviewEditor"
);

let root: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(async () => {
  localStorage.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() =>
    root?.render(
      <MemoryRouter>
        <ReviewEditor
          onClose={() => undefined}
          onSaved={() => Promise.resolve()}
          review={REVIEW}
        />
      </MemoryRouter>
    )
  );
});

afterEach(async () => {
  await act(() => root?.unmount());
  host?.remove();
});

const button = (text: string) =>
  [...(host?.querySelectorAll("button") ?? [])].filter((b) =>
    b.textContent?.includes(text)
  );

it("lists the client's comments and decisions, by note", () => {
  expect(host?.textContent).toContain("Client feedback (1 comments");
  expect(host?.textContent).toContain("Can the [ai] use the serif instead?");
  expect(host?.textContent).toContain("Note 1");
  expect(host?.textContent).toContain("Note 2");
  expect(host?.textContent).toContain("Accepted · Vin");
});

it("filters to the notes with comments", async () => {
  await act(() => button("Has comment")[0]?.click());
  expect(host?.textContent).toContain("Note 1");
  expect(host?.textContent).not.toContain("Tagline");
});

it("jumps to the note on its screen", async () => {
  const marker = () => host?.querySelector('[aria-label="Note 2"]');
  expect(marker()?.className).not.toContain("ring-2");
  await act(() => button("Show")[1]?.click());
  await act(() => new Promise((r) => requestAnimationFrame(() => r(null))));
  expect(marker()?.className).toContain("ring-2");
});
