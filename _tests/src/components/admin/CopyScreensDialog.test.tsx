import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReviewScreen } from "../../../../config/review.js";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/** Screens picked out of an app scan land in this review, as copies. */

const scanScreen = (id: string, title: string) =>
  ({
    id,
    image: null,
    marks: [],
    note: "",
    pins: [
      {
        body: { content: [], type: "doc" },
        id: `${id}-pin`,
        kind: "issue",
        title: "Tight spacing",
        x: 0.1,
        y: 0.1,
      },
    ],
    sourceUrl: `https://pretext.viask.ai/${id}`,
    title,
    viewport: "desktop",
  }) as unknown as ReviewScreen;

const list = vi.fn(() =>
  Promise.resolve([
    { counts: { notes: 1, screens: 2 }, slug: "pretext-scan", title: "Scan" },
    { counts: { notes: 0, screens: 1 }, slug: "pretext", title: "Main" },
  ])
);
const get = vi.fn(() =>
  Promise.resolve({
    doc: {
      screens: [
        scanScreen("a", "Dashboard"),
        scanScreen("b", "Reviewer response"),
      ],
    },
  })
);
vi.mock("../../../../src/services/reviewService", () => ({
  reviewsApi: { get, list },
}));

const { CopyScreensDialog } = await import(
  "../../../../src/components/admin/CopyScreensDialog"
);

let root: Root | null = null;
let host: HTMLDivElement | null = null;
const onAdd = vi.fn();

beforeEach(async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() =>
    root?.render(<CopyScreensDialog currentSlug="pretext" onAdd={onAdd} />)
  );
});

afterEach(async () => {
  await act(() => root?.unmount());
  host?.remove();
});

const button = (text: string) =>
  [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text)
  );
const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));

it("copies the picked screens with fresh ids", async () => {
  await act(() => button("Copy screens from")?.click());
  await settle();
  expect(button("Main")).toBeUndefined();
  await act(() => button("Scan")?.click());
  await settle();
  const boxes = [
    ...document.querySelectorAll<HTMLInputElement>("input[type=checkbox]"),
  ];
  await act(() => boxes[1]?.click());
  await act(() => button("Add 1 screen")?.click());

  const [added] = onAdd.mock.calls[0] ?? [];
  expect(added).toHaveLength(1);
  expect(added[0].title).toBe("Reviewer response");
  expect(added[0].id).not.toBe("b");
  expect(added[0].pins[0].id).not.toBe("b-pin");
  expect(added[0].pins[0].title).toBe("Tight spacing");
});
