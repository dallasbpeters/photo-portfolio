import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import { DEFAULT_REVIEW_DOC } from "../../../config/review.js";
import { ReviewHero } from "../../../src/pages/ReviewHero";
import { authStorage } from "../../../src/services/portfolioService";
import type { ReviewRecord } from "../../../src/services/reviewService";

/** The brand guide is an admin page, so only an admin is linked to it. */

const REVIEW: ReviewRecord = {
  brand: { accent: "#00b493", name: "Pretex[t]" },
  brandKitId: "kit-1",
  clientEmail: null,
  clientName: "Viask.ai",
  createdAt: "2026-11-13T00:00:00.000Z",
  decisions: {},
  designSystemUrl: "https://docs.example.com/components/pretext",
  doc: DEFAULT_REVIEW_DOC,
  feedback: [],
  hasPassword: true,
  id: "r1",
  sent: null,
  slug: "with-kit",
  status: "published",
  title: "With a kit",
  updatedAt: "2026-11-13T00:00:00.000Z",
};

let root: Root | null = null;
let host: HTMLDivElement | null = null;

const linkLabels = async (): Promise<string[]> => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() => {
    root?.render(
      <MemoryRouter>
        <ReviewHero
          hasApp={false}
          intro={null}
          ownerName="Dallas Peters"
          review={REVIEW}
          screenCount={0}
          total={0}
        />
      </MemoryRouter>
    );
  });
  return [...host.querySelectorAll(".review-page__hero-link")].map(
    (link) => link.textContent ?? ""
  );
};

afterEach(async () => {
  authStorage.setToken(null);
  await act(() => root?.unmount());
  host?.remove();
});

it("leaves the brand guide out for a client, who cannot open it", async () => {
  expect(await linkLabels()).toEqual(["Design system docs ↗"]);
});

it("links the brand guide for a signed-in admin", async () => {
  authStorage.setToken("admin-token");
  const labels = await linkLabels();
  expect(labels).toContain("Brand guide →");
  expect(
    host?.querySelector('a[href="/admin/brand-kits/kit-1/guide"]')
  ).not.toBeNull();
});
