import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReviewRecord } from "../../../../src/services/reviewService";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Find and replace in the review editor's panel changes every instance in
 * the written review, saves like any other edit, and can be undone.
 */

const update = vi.fn((_slug: string, input: Partial<ReviewRecord>) =>
  Promise.resolve({ ...REVIEW, ...input })
);

vi.mock("../../../../src/services/reviewService", () => ({
  reviewsApi: { update },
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

const REVIEW: ReviewRecord = {
  brand: null,
  brandKitId: null,
  clientEmail: null,
  clientName: "",
  createdAt: "2026-10-18T00:00:00Z",
  decisions: {},
  doc: {
    boardId: null,
    brief: "",
    briefCoverage: [],
    closing: "We recommend starting with the header.",
    concepts: [],
    intro: "",
    merge: null,
    screens: [],
    sections: [
      { body: "Overall, we recommend less.", id: "s1", title: "We recommend" },
    ],
    summary: "",
  },
  feedback: [],
  hasPassword: false,
  id: "r1",
  sent: null,
  slug: "pretext",
  status: "draft",
  title: "Pretext",
  updatedAt: "2026-10-18T00:00:00Z",
};

const { ReviewEditor } = await import(
  "../../../../src/components/admin/ReviewEditor"
);

let root: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(async () => {
  update.mockClear();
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

const wait = (ms: number) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

const field = (label: string): HTMLInputElement => {
  const found = [...(host?.querySelectorAll("label") ?? [])].find(
    (l) => l.textContent?.trim() === label
  );
  const input = found?.htmlFor ? document.getElementById(found.htmlFor) : null;
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`No field labelled ${label}`);
  }
  return input;
};

const type = (input: HTMLInputElement, value: string) =>
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

const replaceAll = () =>
  [...(host?.querySelectorAll("button") ?? [])].find((b) =>
    b.textContent?.includes("Replace all")
  );

it("replaces every instance and saves the result", async () => {
  expect(replaceAll()?.disabled).toBe(true);
  await type(field("Find"), "we recommend");
  await type(field("Replace with"), "I recommend");
  expect(host?.textContent).toContain("Found in 3 places");

  await act(() => replaceAll()?.click());
  await wait(1500);

  expect(update).toHaveBeenCalledTimes(1);
  const doc = update.mock.calls[0]?.[1]?.doc;
  expect(doc?.closing).toBe("I recommend starting with the header.");
  expect(doc?.sections[0]).toMatchObject({
    body: "Overall, I recommend less.",
    title: "I recommend",
  });
  expect(host?.textContent).toContain("Found in 0 places");
  expect(
    [...(host?.querySelectorAll("input") ?? [])].some(
      (input) =>
        input.value === "I recommend" && input !== field("Replace with")
    )
  ).toBe(true);
});
