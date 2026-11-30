import "../../../../src/index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { GalleryShare } from "../../../../config/gallery";
import type { CollectionItem } from "../../../../src/types";

/**
 * A collection's client links in the admin: what the client did on each,
 * their favorites marked on request, and a new link made in place.
 */

const items: CollectionItem[] = ["#3b2f2f", "#1d3557", "#264653"].map(
  (_fill, i) => ({
    alt: null,
    height: 300,
    id: `0000000${i}-0000-0000-0000-000000000000`,
    kind: "image",
    title: i === 1 ? "First dance" : null,
    url: `https://x.public.blob.vercel-storage.com/shoot/IMG_00${i}.jpg`,
    width: 300,
  })
);

const SHARE: GalleryShare = {
  allowDownloads: true,
  clientEmail: "jane@example.com",
  clientName: "Jane",
  clientNote: "Can we see this one in black and white too?",
  createdAt: "2026-11-28T00:00:00Z",
  expiresAt: "2026-12-31T23:59:59.999Z",
  hasPassword: true,
  lastViewedAt: "2026-11-30T17:00:00Z",
  message: "",
  pickLimit: 25,
  picks: [items[1]?.id ?? ""],
  revokedAt: null,
  submittedAt: "2026-11-30T17:00:00Z",
  title: "Jane & Sam · Wedding",
  token: "AbCdEfGhIjKlMnOpQrSt-_",
  viewCount: 4,
};

const create = vi.fn((_id: string, settings: Record<string, unknown>) =>
  Promise.resolve({
    ...SHARE,
    ...settings,
    picks: [],
    submittedAt: null,
    token: "NewNewNewNewNewNewNe-_",
    viewCount: 0,
  })
);
vi.mock("../../../../src/services/galleryService", () => ({
  galleryLink: (t: string) => `https://example.com/gallery/${t}`,
  galleryLinksApi: {
    create: (id: string, s: Record<string, unknown>) => create(id, s),
    list: () => Promise.resolve([SHARE]),
    revoke: vi.fn(),
    update: vi.fn(),
  },
}));

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

it("shows what the client did and marks their favorites", async () => {
  await page.viewport(1100, 800);
  const { GalleryLinks } = await import(
    "../../../../src/components/admin/GalleryLinks"
  );
  const { ConfirmProvider } = await import(
    "../../../../src/components/admin/ConfirmProvider"
  );
  const onShowPicks = vi.fn();
  host = document.createElement("div");
  host.className = "dark bg-black p-6";
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      <ConfirmProvider>
        <GalleryLinks
          collectionId="c0000000-0000-0000-0000-000000000000"
          collectionName="Jane & Sam · Wedding"
          items={items}
          onShowPicks={onShowPicks}
        />
      </ConfirmProvider>
    );
    await Promise.resolve();
  });
  await vi.waitFor(() => {
    expect(host?.textContent).toContain("1 favorite · sent by Jane");
  });
  expect(host?.textContent).toContain("Opened 4 times");
  expect(host?.textContent).toContain("Live · password");

  await act(async () => {
    document
      .querySelector<HTMLButtonElement>('[aria-label="Show favorites below"]')
      ?.click();
    await Promise.resolve();
  });
  expect(onShowPicks).toHaveBeenCalledWith([items[1]?.id]);

  const share = [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Share with a client")
  );
  await act(async () => {
    share?.click();
    await Promise.resolve();
  });
  expect(host?.querySelector("form")).not.toBeNull();
  const make = [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Make link")
  );
  await act(async () => {
    make?.click();
    await Promise.resolve();
  });
  await vi.waitFor(() => expect(create).toHaveBeenCalled());
  expect(create.mock.calls[0]?.[1]).toMatchObject({
    allowDownloads: true,
    expiresAt: null,
    pickLimit: null,
    title: "Jane & Sam · Wedding",
  });
});
