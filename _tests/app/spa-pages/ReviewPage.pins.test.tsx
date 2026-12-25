import "../../../app/spa-pages/ReviewPage.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_REVIEW_DOC, type ReviewPin } from "../../../config/review.js";
import type { ReviewRecord } from "../../../services/reviewService";
import { MemoryRouter, Route, Routes } from "../../support/nextRouter";

/**
 * A pin on the screenshot brings its note to the top of the window, and a
 * note brings its pin into view on the screenshot.
 */

const pin = (id: string, title: string, y: number): ReviewPin => ({
  body: "A long explanation. ".repeat(40),
  id,
  kind: "issue",
  title,
  x: 0.5,
  y,
});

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
          pin("a", "First", 0.1),
          pin("b", "Second", 0.5),
          pin("c", "Third", 0.9),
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
  slug: "pins",
  status: "published",
  title: "Pins",
  updatedAt: "2026-11-13T00:00:00.000Z",
};

vi.mock("../../../services/reviewService", () => ({
  ReviewLockedError: class extends Error {},
  reviewsApi: { get: () => Promise.resolve(REVIEW) },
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

afterEach(async () => {
  await act(() => root?.unmount());
  host?.remove();
});

const mount = async (): Promise<HTMLDivElement> => {
  const el = document.createElement("div");
  host = el;
  document.body.append(el);
  root = createRoot(el);
  await act(() => {
    root?.render(
      <MemoryRouter initialEntries={["/review/pins"]}>
        <Routes>
          <Route element={<ReviewPage />} path="/review/:slug" />
        </Routes>
      </MemoryRouter>
    );
  });
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
  return el;
};

const pinButton = (el: HTMLElement, label: string): HTMLButtonElement =>
  el.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement;

const isShown = (pinEl: HTMLElement): boolean =>
  pinEl.classList.contains("review-page__pin--shown");

it("scrolls a clicked pin's note to the top and marks it", async () => {
  const el = await mount();

  const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
  const third = pinButton(el, "Note 3: Third");
  await act(() => third.click());

  const note = document.getElementById("note-c");
  expect(scrolled.mock.contexts[0]).toBe(note);
  expect(scrolled.mock.calls[0]?.[0]).toMatchObject({ block: "start" });
  // Marked, and still laid out as a note: number beside the text.
  expect(note?.classList.contains("review-page__note--shown")).toBe(true);
  expect(note?.classList.contains("review-page__note")).toBe(true);
  expect(getComputedStyle(note as HTMLElement).display).toBe("grid");
  scrolled.mockRestore();
});

it("rings a clicked note's pin and brings it into view", async () => {
  const el = await mount();
  const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
  const third = pinButton(el, "Note 3: Third");
  const title = document
    .getElementById("note-c")
    ?.querySelector(".review-page__note-title") as HTMLElement;
  await act(() => title.click());

  // The pin itself, or the pane its picture scrolls in when it has one.
  expect([third, third.closest(".review-page__figure")]).toContain(
    scrolled.mock.contexts[0]
  );
  expect(isShown(third)).toBe(true);

  // A keyboard reaches the same thing through the note's number, and only
  // one pin is ringed at a time.
  const second = pinButton(el, "Note 2: Second");
  await act(() => pinButton(el, "Show note 2 on the screenshot").click());
  expect(isShown(second)).toBe(true);
  expect(isShown(third)).toBe(false);
  scrolled.mockRestore();
});

it("leaves the picture alone when a click in a note was for its text", async () => {
  const el = await mount();
  const third = pinButton(el, "Note 3: Third");
  const body = document
    .getElementById("note-c")
    ?.querySelector(".review-page__note-body") as HTMLElement;
  window.getSelection()?.selectAllChildren(body);
  await act(() => body.click());
  expect(isShown(third)).toBe(false);
  window.getSelection()?.removeAllRanges();
});
