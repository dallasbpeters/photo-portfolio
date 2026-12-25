import "../../../app/spa-pages/ReviewPage.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_REVIEW_DOC } from "../../../config/review.js";
import type { ReviewRecord } from "../../../services/reviewService";
import { MemoryRouter, Route, Routes } from "../../support/nextRouter";

/**
 * The client answers each numbered note on the page: Accepted or Not doing,
 * and a comment on that note alone. Praise has nothing to answer.
 */

const REVIEW: ReviewRecord = {
  brand: null,
  brandKitId: null,
  clientEmail: null,
  clientName: "Vin",
  createdAt: "2026-11-13T00:00:00.000Z",
  decisions: {},
  doc: {
    ...DEFAULT_REVIEW_DOC,
    screens: [
      {
        id: "s1",
        image: {
          height: 500,
          url: "https://blob.example.com/s1.png",
          width: 1000,
        },
        marks: [],
        note: "",
        pins: [
          {
            body: "Too faint.",
            id: "p1",
            kind: "issue",
            title: "Low contrast",
            x: 0.2,
            y: 0.2,
          },
          {
            body: "Clear.",
            id: "p2",
            kind: "praise",
            title: "Good nav",
            x: 0.5,
            y: 0.5,
          },
        ],
        sourceUrl: "",
        title: "Home",
        viewport: "desktop",
      },
    ],
  },
  feedback: [],
  hasPassword: false,
  id: "r1",
  sent: null,
  slug: "audit",
  status: "published",
  title: "Audit",
  updatedAt: "2026-11-13T00:00:00.000Z",
};

const decide = vi.fn(
  async (_slug: string, input: { by: string; status: string | null }) =>
    input.status
      ? { at: "2026-11-20T00:00:00.000Z", by: input.by, status: input.status }
      : null
);
const comment = vi.fn(
  async (_slug: string, input: Record<string, unknown>) => ({
    ...input,
    createdAt: "2026-11-20T01:00:00.000Z",
    id: "f1",
    resolved: false,
  })
);

vi.mock("../../../services/reviewService", () => ({
  ReviewLockedError: class extends Error {},
  reviewsApi: { comment, decide, get: () => Promise.resolve(REVIEW) },
}));
vi.mock("../../../site", () => ({
  siteConfig: { domain: "www.dallaspeters.com", key: "dallas-images" },
}));
vi.mock("../../../theme/SiteSettingsProvider", () => ({
  useSiteSettings: () => ({
    settings: { ownerName: "Dallas Peters", theme: { accent: "#7c7f01" } },
  }),
}));
vi.mock("../../../app/spa-pages/pagePdf", () => ({
  downloadPagePdf: vi.fn(),
  downloadReviewPdf: vi.fn(),
}));

const { ReviewPage } = await import("../../../app/spa-pages/ReviewPage");

let root: Root | null = null;
let host: HTMLDivElement | null = null;

const flush = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

const type = (el: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
};

const button = (label: string) =>
  [...(host?.querySelectorAll("button") ?? [])].find(
    (b) => b.textContent === label
  ) as HTMLButtonElement;

// Test files share the browser's storage, so a name another review test saved
// would skip the name prompt this test answers. Start from no saved name.
beforeEach(() => {
  localStorage.removeItem("review-author");
});

afterEach(async () => {
  await act(() => root?.unmount());
  host?.remove();
  localStorage.removeItem("review-author");
});

describe("ReviewPage note answers", () => {
  it("asks a name once, marks a note accepted, and comments on it", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(() => {
      root?.render(
        <MemoryRouter initialEntries={["/review/audit"]}>
          <Routes>
            <Route element={<ReviewPage />} path="/review/:slug" />
          </Routes>
        </MemoryRouter>
      );
    });
    await flush();

    // One answer bar: the praise note has none.
    expect(host.querySelectorAll(".note-response")).toHaveLength(1);
    expect(button("Download Excel")).toBeTruthy();

    await act(() => button("Accepted").click());
    await act(() =>
      type(
        host?.querySelector(
          '.note-response input[aria-label="Your name"]'
        ) as HTMLInputElement,
        "Jaafar"
      )
    );
    await act(() =>
      (
        document.querySelector(".note-response__form") as HTMLFormElement
      ).requestSubmit()
    );
    await flush();
    expect(decide).toHaveBeenCalledWith("audit", {
      by: "Jaafar",
      pinId: "p1",
      status: "accepted",
    });
    expect(button("Accepted").getAttribute("aria-pressed")).toBe("true");
    expect(host.querySelector(".note-response__by")?.textContent).toContain(
      "Jaafar"
    );

    await act(() => button("Comment").click());
    await act(() =>
      type(
        host?.querySelector(
          'textarea[aria-label="Your comment on this note"]'
        ) as HTMLTextAreaElement,
        "Next sprint"
      )
    );
    await act(() =>
      (
        document.querySelector(".note-response__form") as HTMLFormElement
      ).requestSubmit()
    );
    await flush();
    expect(comment).toHaveBeenCalledWith(
      "audit",
      expect.objectContaining({
        body: "Next sprint",
        pinId: "p1",
        screenId: "s1",
      })
    );
    expect(host.querySelector(".note-response__list")?.textContent).toContain(
      "Next sprint"
    );
    // A note's comment stays on the note, not in the screen's comments.
    expect(host.querySelector(".review-feedback__list")).toBeNull();

    // Pressing the chosen answer again clears it, without asking the name.
    await act(() => button("Accepted").click());
    await flush();
    expect(decide).toHaveBeenLastCalledWith("audit", {
      by: "Jaafar",
      pinId: "p1",
      status: null,
    });
    expect(button("Accepted").getAttribute("aria-pressed")).toBe("false");
  });
});
