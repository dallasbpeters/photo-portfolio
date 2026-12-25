import "../../../index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { Gallery, GalleryLocked } from "../../../config/gallery";
import { MemoryRouter, Route, Routes } from "../../support/nextRouter";

/**
 * A client gallery from the client's side: the password first when there is
 * one, then the photos, a heart on each, favorites on their own, and the
 * download buttons only when the owner allowed them.
 */

const picture = (fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${fill}"/></svg>`
  )}`;

const GALLERY: Gallery = {
  allowDownloads: true,
  clientName: null,
  expiresAt: "2026-12-31T23:59:59.999Z",
  items: ["#041045", "#f2c14e", "#7a9e7e"].map((fill, i) => ({
    alt: null,
    height: 300,
    id: `0000000${i}-0000-0000-0000-000000000000`,
    kind: "image" as const,
    title: `Photo ${i + 1}`,
    url: picture(fill),
    width: 400,
  })),
  message: "Heart your favorites and send them back.",
  pickLimit: 2,
  picks: [],
  submittedAt: null,
  title: "Smith wedding",
};

let state: Gallery | GalleryLocked = GALLERY;
const get = vi.fn(() => Promise.resolve(state));
const unlock = vi.fn((_t: string, _pw: string) => {
  state = GALLERY;
  return Promise.resolve();
});
const pick = vi.fn((_t: string, id: string, picked: boolean) =>
  Promise.resolve({ picks: picked ? [id] : [] })
);
vi.mock("../../../services/galleryService", () => ({
  galleryApi: {
    get: () => get(),
    pick: (t: string, id: string, picked: boolean) => pick(t, id, picked),
    submit: () => Promise.resolve({ submittedAt: new Date().toISOString() }),
    unlock: (t: string, pw: string) => unlock(t, pw),
  },
}));

let root: Root | null = null;
let host: HTMLElement | null = null;

beforeEach(() => {
  state = GALLERY;
  get.mockClear();
  pick.mockClear();
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const open = async () => {
  await page.viewport(1280, 900);
  const { GalleryPage } = await import("../../../app/spa-pages/GalleryPage");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      <MemoryRouter initialEntries={["/gallery/AbCdEfGhIjKlMnOpQrSt-_"]}>
        <Routes>
          <Route element={<GalleryPage />} path="/gallery/:token" />
        </Routes>
      </MemoryRouter>
    );
    await Promise.resolve();
  });
  await vi.waitFor(() => {
    expect(document.querySelector(".gallery-page__title")).not.toBeNull();
  });
};

const button = (name: string) =>
  [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(name)
  );

it("asks for the password before showing a locked gallery", async () => {
  state = { locked: true, title: "Smith wedding" };
  await open();
  expect(document.querySelectorAll(".gallery-tile")).toHaveLength(0);
  const input = document.querySelector<HTMLInputElement>(
    "input[type=password]"
  );
  expect(input).not.toBeNull();
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set;
    setter?.call(input, "pass1");
    input?.dispatchEvent(new Event("input", { bubbles: true }));
    await Promise.resolve();
  });
  await act(async () => {
    button("Open gallery")?.click();
    await Promise.resolve();
  });
  await vi.waitFor(() => {
    expect(document.querySelectorAll(".gallery-tile")).toHaveLength(3);
  });
  expect(unlock).toHaveBeenCalledWith("AbCdEfGhIjKlMnOpQrSt-_", "pass1");
});

it("marks a favorite and shows favorites on their own", async () => {
  await open();
  expect(document.querySelectorAll(".gallery-tile")).toHaveLength(3);
  expect(button("Favorites 0 of 2")).toBeDefined();
  const heart = document.querySelector<HTMLButtonElement>(
    ".gallery-tile__pick"
  );
  await act(async () => {
    heart?.click();
    await Promise.resolve();
  });
  await vi.waitFor(() => {
    expect(heart?.getAttribute("aria-pressed")).toBe("true");
  });
  expect(pick).toHaveBeenCalledWith(
    "AbCdEfGhIjKlMnOpQrSt-_",
    GALLERY.items[0]?.id,
    true
  );
  await act(async () => {
    button("Favorites 1 of 2")?.click();
    await Promise.resolve();
  });
  expect(document.querySelectorAll(".gallery-tile")).toHaveLength(1);
  expect(button("Download favorites")).toBeDefined();
});

it("offers no downloads when the owner turned them off", async () => {
  state = { ...GALLERY, allowDownloads: false };
  await open();
  expect(button("Download all")).toBeUndefined();
  await act(async () => {
    document.querySelector<HTMLButtonElement>(".gallery-tile__open")?.click();
    await Promise.resolve();
  });
  await vi.waitFor(() => {
    expect(document.querySelector(".gallery-viewer")).not.toBeNull();
  });
  expect(document.querySelector(".gallery-viewer a[download]")).toBeNull();
  expect(document.querySelector(".gallery-viewer__where")?.textContent).toBe(
    "1 of 3"
  );
});
