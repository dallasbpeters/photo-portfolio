import "../../../app/spa-pages/ReviewPage.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_REVIEW_DOC } from "../../../config/review.js";
import type { ReviewRecord } from "../../../services/reviewService";
import { MemoryRouter, Route, Routes } from "../../support/nextRouter";

/** A review whose document names an app frames it under the opening. */

const REVIEW: ReviewRecord = {
  brand: null,
  brandKitId: null,
  clientEmail: null,
  clientName: "Vin",
  createdAt: "2026-11-13T00:00:00.000Z",
  decisions: {},
  doc: {
    ...DEFAULT_REVIEW_DOC,
    app: {
      height: 800,
      title: "Study workspace",
      url: "https://demo.example.com/",
    },
  },
  feedback: [],
  hasPassword: false,
  id: "r1",
  sent: null,
  slug: "with-app",
  status: "published",
  title: "With an app",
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

it("frames the review's app, sandboxed, with a link to open it", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() => {
    root?.render(
      <MemoryRouter initialEntries={["/review/with-app"]}>
        <Routes>
          <Route element={<ReviewPage />} path="/review/:slug" />
        </Routes>
      </MemoryRouter>
    );
  });
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

  const frame = host.querySelector("#interactive-app iframe");
  expect(frame?.getAttribute("src")).toBe("https://demo.example.com/");
  expect(frame?.getAttribute("title")).toBe("Study workspace");
  expect(frame?.getAttribute("loading")).toBe("lazy");
  expect(frame?.getAttribute("sandbox")).toContain("allow-scripts");
  expect(getComputedStyle(frame as HTMLElement).height).toBe("800px");
  const open = host.querySelector<HTMLAnchorElement>(
    '#interactive-app a[target="_blank"]'
  );
  expect(open?.href).toBe("https://demo.example.com/");
  expect(host.querySelector('a[href="#interactive-app"]')).not.toBeNull();
});
